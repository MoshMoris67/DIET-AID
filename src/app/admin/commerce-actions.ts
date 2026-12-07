'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const uuid = z.string().uuid();
const go = (path: string, q: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}${q}`);
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const err = (m: string) => `error=${encodeURIComponent(m)}`;

const product = z.object({ id: uuid.optional().or(z.literal('')), name: z.string().trim().min(2, 'Enter a name').max(120), slug: z.string().trim().max(80).optional(), sku: z.string().trim().max(40).optional(),
  category_id: uuid, price: z.coerce.number().int().min(0).max(100_000_000), short_description: z.string().trim().max(200).optional(), description: z.string().trim().max(3000).optional(),
  ingredients: z.string().trim().max(2000).optional(), nutritional_info: z.string().trim().max(2000).optional(), low_stock_threshold: z.coerce.number().int().min(0).max(100000), status: z.enum(['draft', 'active', 'inactive']) });
export async function saveProductAction(fd: FormData): Promise<void> {
  const p = product.safeParse(Object.fromEntries(fd)); const back = fd.get('id') ? `/admin/products/${fd.get('id')}` : '/admin/products/new';
  if (!p.success) go(back, err(p.error.issues[0]?.message ?? 'Please check the form.'));
  const v = p.data!; const row = { name: v.name, slug: slugify(v.slug || v.name), sku: v.sku || null, category_id: v.category_id, price: v.price, short_description: v.short_description || null, description: v.description || null, ingredients: v.ingredients || null, nutritional_info: v.nutritional_info || null, low_stock_threshold: v.low_stock_threshold, status: v.status };
  const supabase = await createClient();
  if (v.id) { const { data, error } = await supabase.from('products').update(row).eq('id', v.id).select('id'); if (error || !data?.length) go(back, err(error?.code === '23505' ? 'That slug or SKU is already used.' : 'Could not save (permission?).')); revalidatePath('/admin/products'); revalidatePath('/shop'); go(back, 'saved=1'); }
  const { data, error } = await supabase.from('products').insert(row).select('id').single();
  if (error || !data) go(back, err(error?.code === '23505' ? 'That slug or SKU is already used.' : 'Could not create the product.'));
  revalidatePath('/admin/products'); redirect(`/admin/products/${data!.id}?saved=1`);
}
const IMG: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export async function uploadProductImageAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('product_id')); const f = fd.get('image'); const back = `/admin/products/${id}`;
  if (!(f instanceof File) || !f.size) go(back, err('Choose an image.')); const file = f as File;
  if (!IMG[file.type] || file.size > 3 * 1024 * 1024) go(back, err('Use a JPG, PNG or WebP under 3 MB.'));
  const supabase = await createClient(); const path = `${id}/${randomUUID()}.${IMG[file.type]}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type }); if (error) go(back, err('Upload failed.'));
  const { count } = await supabase.from('product_images').select('id', { count: 'exact', head: true }).eq('product_id', id);
  await supabase.from('product_images').insert({ product_id: id, storage_path: path, alt: String(fd.get('alt') ?? '').slice(0, 120) || null, sort_order: count ?? 0 });
  revalidatePath(back); revalidatePath('/shop'); go(back, 'saved=image');
}
export async function deleteProductImageAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); const pid = uuid.parse(fd.get('product_id')); const supabase = await createClient();
  const { data } = await supabase.from('product_images').select('storage_path').eq('id', id).maybeSingle();
  if (data) { await supabase.storage.from('product-images').remove([data.storage_path]); await supabase.from('product_images').delete().eq('id', id); }
  revalidatePath(`/admin/products/${pid}`); redirect(`/admin/products/${pid}`);
}

const move = z.object({ product_id: uuid, movement_type: z.enum(['stock_received', 'adjustment_in', 'adjustment_out']), quantity: z.coerce.number().int().min(1).max(100000), note: z.string().trim().max(200).optional() });
export async function stockMovementAction(fd: FormData): Promise<void> {
  const p = move.safeParse(Object.fromEntries(fd)); if (!p.success) go('/admin/inventory', err('Enter a quantity of at least 1.'));
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('inventory_movements').insert({ product_id: p.data!.product_id, movement_type: p.data!.movement_type, quantity: p.data!.quantity, note: p.data!.note || null, created_by: user!.id });
  revalidatePath('/admin/inventory'); go('/admin/inventory', error ? err(error.message.includes('stock_on_hand') || error.code === '23514' ? 'Stock cannot go below zero.' : 'Could not record the movement (permission?).') : 'saved=1');
}

export async function setOrderStatusAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('order_id')); const st = z.enum(['processing', 'dispatched', 'delivered', 'cancelled', 'refunded']).safeParse(fd.get('status')); if (!st.success) go(`/admin/orders/${id}`, err('Invalid status.'));
  const { error } = await (await createClient()).rpc('set_order_status', { p_order: id, p_status: st.data!, p_note: String(fd.get('note') ?? '').slice(0, 300) });
  revalidatePath('/admin/orders'); go(`/admin/orders/${id}`, error ? err(error.message.includes('invalid_transition') ? 'That status change is not allowed.' : 'Could not update (permission?).') : 'saved=1');
}
export async function overrideFeeAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('order_id')); const fee = Math.floor(Number(fd.get('fee'))); const reason = String(fd.get('reason') ?? '').trim().slice(0, 200);
  const { error } = await (await createClient()).rpc('override_delivery_fee', { p_order: id, p_fee: fee, p_reason: reason });
  go(`/admin/orders/${id}`, error ? err('Could not override: the order must be unpaid delivery, with a reason.') : 'saved=1');
}

export async function addZoneAction(fd: FormData): Promise<void> {
  const name = z.string().trim().min(2).max(60).safeParse(fd.get('name')); if (!name.success) go('/admin/deliveries', err('Enter a zone name.'));
  const { error } = await (await createClient()).from('delivery_zones').insert({ name: name.data!, description: String(fd.get('description') ?? '').slice(0, 200) || null });
  revalidatePath('/admin/deliveries'); go('/admin/deliveries', error ? err(error.code === '23505' ? 'That zone already exists.' : 'Could not add the zone.') : 'saved=1');
}
export async function toggleZoneAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); await (await createClient()).from('delivery_zones').update({ active: fd.get('active') === 'true' }).eq('id', id); revalidatePath('/admin/deliveries'); redirect('/admin/deliveries');
}
export async function addLocationAction(fd: FormData): Promise<void> {
  const zone = uuid.parse(fd.get('zone_id')); const loc = z.string().trim().min(2).max(80).safeParse(fd.get('location_name')); if (!loc.success) go('/admin/deliveries', err('Enter a location.'));
  const { error } = await (await createClient()).from('delivery_zone_locations').insert({ zone_id: zone, location_name: loc.data! });
  revalidatePath('/admin/deliveries'); go('/admin/deliveries', error ? err(error.code === '23505' ? 'That location already belongs to a zone.' : 'Could not add the location.') : 'saved=1');
}
export async function removeLocationAction(fd: FormData): Promise<void> { await (await createClient()).from('delivery_zone_locations').delete().eq('id', uuid.parse(fd.get('id'))); revalidatePath('/admin/deliveries'); redirect('/admin/deliveries'); }
export async function addRateAction(fd: FormData): Promise<void> {
  const zone = uuid.parse(fd.get('zone_id')); const charge = Math.floor(Number(fd.get('charge'))); if (!Number.isFinite(charge) || charge < 0 || charge > 10_000_000) go('/admin/deliveries', err('Enter a valid charge.'));
  const supabase = await createClient(); await supabase.from('delivery_rates').update({ active: false }).eq('zone_id', zone).eq('active', true);   // old rates are kept for history
  const { error } = await supabase.from('delivery_rates').insert({ zone_id: zone, charge }); revalidatePath('/admin/deliveries'); go('/admin/deliveries', error ? err('Could not save the rate.') : 'saved=1');
}

const exp = z.object({ category: z.string().trim().min(2).max(60), description: z.string().trim().min(2).max(200), amount: z.coerce.number().int().min(1).max(1_000_000_000), incurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
export async function addExpenseAction(fd: FormData): Promise<void> {
  const p = exp.safeParse(Object.fromEntries(fd)); if (!p.success) go('/admin/expenses', err('Complete all fields with a valid amount.'));
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('expenses').insert({ ...p.data!, recorded_by: user!.id }); revalidatePath('/admin/expenses'); go('/admin/expenses', error ? err('Could not save (permission?).') : 'saved=1');
}

'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { friendlyCommerceError } from '@/lib/commerce-errors';
import { getSessionUser } from '@/lib/auth/session';
import { startPesapalForPayment, paymentsReady } from '@/lib/payments/start';

const safeBack = (p: string) => (/^\/[A-Za-z0-9/_-]*$/.test(p) ? p : '/cart');

export async function addToCartAction(fd: FormData): Promise<void> {
  const productId = z.string().uuid().parse(fd.get('product_id')); const qty = Math.min(Math.max(Number(fd.get('quantity') ?? 1) || 1, 1), 100); const back = safeBack(String(fd.get('return_to') ?? '/cart'));
  const user = await getSessionUser(); if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!user.roles.includes('customer')) redirect(`${back}?cart=customers_only`);
  const supabase = await createClient();
  await supabase.from('carts').upsert({ customer_id: user.id }, { onConflict: 'customer_id' });
  const { data: cart } = await supabase.from('carts').select('id').eq('customer_id', user.id).single();
  const { data: ex } = await supabase.from('cart_items').select('quantity').eq('cart_id', cart!.id).eq('product_id', productId).maybeSingle();
  const { data: prod } = await supabase.from('products').select('stock_on_hand').eq('id', productId).eq('status', 'active').maybeSingle();
  if (!prod) redirect(`${back}?cart=unavailable`);
  const total = Math.min((ex?.quantity ?? 0) + qty, 100, Math.max(prod!.stock_on_hand, 1));
  await supabase.from('cart_items').upsert({ cart_id: cart!.id, product_id: productId, quantity: total }, { onConflict: 'cart_id,product_id' });
  revalidatePath('/', 'layout'); redirect('/cart?added=1');
}
export async function updateCartAction(fd: FormData): Promise<void> {
  const productId = z.string().uuid().parse(fd.get('product_id')); const qty = Math.min(Math.max(Math.floor(Number(fd.get('quantity'))), 0), 100);
  const user = await getSessionUser(); if (!user) redirect('/login?next=/cart'); const supabase = await createClient();
  const { data: cart } = await supabase.from('carts').select('id').eq('customer_id', user.id).maybeSingle();
  if (cart) { if (qty === 0) await supabase.from('cart_items').delete().eq('cart_id', cart.id).eq('product_id', productId); else await supabase.from('cart_items').update({ quantity: qty }).eq('cart_id', cart.id).eq('product_id', productId); }
  revalidatePath('/', 'layout'); redirect('/cart');
}

const schema = z.object({ fulfilment: z.enum(['delivery', 'collection']), location: z.string().trim().max(120).optional(), address: z.string().trim().max(300).optional(), phone: z.string().trim().max(30).optional(), appointment_id: z.string().uuid().optional().or(z.literal('')) });
export async function checkoutAction(_: { error?: string } | undefined, fd: FormData): Promise<{ error?: string } | undefined> {
  const p = schema.safeParse(Object.fromEntries(fd)); if (!p.success) return { error: 'Please complete the delivery details.' };
  const v = p.data; const user = await getSessionUser(); if (!user) redirect('/login?next=/checkout');
  if (!paymentsReady()) return { error: 'Online payments are not available yet, so no order was created. Please try again later.' };
  const supabase = await createClient();
  const { data: cart } = await supabase.from('carts').select('id').eq('customer_id', user.id).maybeSingle();
  const { data: items } = cart ? await supabase.from('cart_items').select('product_id,quantity').eq('cart_id', cart.id) : { data: [] };
  const appointmentId = v.appointment_id || null;
  if (!items?.length && !appointmentId) return { error: 'Your cart is empty.' };
  let orderId: string | null = null;
  if (items?.length) {
    const { data, error } = await supabase.rpc('place_order', { p_items: items as never, p_fulfilment: v.fulfilment, p_location: v.location ?? null, p_address: v.address ?? null, p_phone: v.phone ?? null });
    if (error || !data) return { error: friendlyCommerceError(error?.message) };
    orderId = data;
  }
  const { data: rows, error: pe } = await supabase.rpc('create_checkout_payment', { p_order: orderId as never, p_appointment: appointmentId as never });
  const pay = rows?.[0]; if (pe || !pay) return { error: friendlyCommerceError(pe?.message) };
  if (cart && orderId) await supabase.from('cart_items').delete().eq('cart_id', cart.id);        // the order now owns these lines
  const res = await startPesapalForPayment({ paymentId: pay.payment_id, reference: pay.reference, amount: Number(pay.amount), currency: pay.currency, description: [appointmentId && 'Consultation deposit', orderId && 'Products'].filter(Boolean).join(' + ') });
  if (!res.redirectUrl) return { error: orderId ? `${res.error} Your order was saved — you can pay for it from My orders.` : res.error };
  revalidatePath('/', 'layout'); redirect(res.redirectUrl);
}

export async function payOrderAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('order_id'));
  if (!paymentsReady()) redirect(`/account/orders/${id}?error=${encodeURIComponent('Online payments are not available right now.')}`);
  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc('create_checkout_payment', { p_order: id, p_appointment: null as never });
  const pay = rows?.[0]; if (error || !pay) redirect(`/account/orders/${id}?error=${encodeURIComponent(friendlyCommerceError(error?.message))}`);
  const res = await startPesapalForPayment({ paymentId: pay!.payment_id, reference: pay!.reference, amount: Number(pay!.amount), currency: pay!.currency, description: 'Products' });
  if (!res.redirectUrl) redirect(`/account/orders/${id}?error=${encodeURIComponent(res.error ?? 'Could not start payment.')}`);
  redirect(res.redirectUrl!);
}
export async function cancelOrderAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('order_id')); const { error } = await (await createClient()).rpc('cancel_my_order', { p_order: id });
  revalidatePath('/account/orders'); redirect(`/account/orders/${id}?${error ? `error=${encodeURIComponent(friendlyCommerceError(error.message))}` : 'cancelled=1'}`);
}
void createServiceClient;

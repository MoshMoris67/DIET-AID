'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { hasPermission } from '@/lib/auth/session';
import { isServiceRoleConfigured, siteUrl } from '@/lib/env';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

async function need(perm: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  if (!(await hasPermission(perm))) return { ok: false, error: 'You do not have permission to do that.' };
  return { ok: true };
}

const list = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
const nutritionistSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter the full name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone number').or(z.literal('')),
  category_id: z.string().uuid('Choose a category'),
  qualifications: z.string().trim().min(3, 'Enter the verified qualifications').max(500),
  years_experience: z.coerce.number().int().min(0).max(70),
  specializations: z.string().transform(list),
  bio: z.string().trim().max(2000),
  modes: z.array(z.enum(['online_video', 'telephone', 'physical'])).min(1, 'Choose at least one consultation type'),
  verified: z.literal('on', { errorMap: () => ({ message: 'Confirm you have verified the qualifications' }) }),
});
const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function createNutritionistAction(_: FormState, fd: FormData): Promise<FormState> {
  const auth = await need('nutritionists.manage');
  if (!auth.ok) return { error: auth.error };
  if (!isServiceRoleConfigured) return { error: 'The server is missing SUPABASE_SERVICE_ROLE_KEY, so accounts cannot be created yet.' };
  const parsed = nutritionistSchema.safeParse({ ...Object.fromEntries(fd), modes: fd.getAll('modes') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const photo = fd.get('photo');
  if (photo instanceof File && photo.size > 0) {
    if (!PHOTO_TYPES[photo.type]) return { fieldErrors: { photo: 'Use a JPG, PNG or WebP image' } };
    if (photo.size > 3 * 1024 * 1024) return { fieldErrors: { photo: 'Image must be under 3 MB' } };
  }
  const service = createServiceClient();
  // Random throw-away password: the nutritionist sets their own via the emailed reset link.
  const { data: created, error: cErr } = await service.auth.admin.createUser({
    email: v.email, password: `${randomUUID()}${randomUUID()}`, email_confirm: true,
    app_metadata: { provisioned: true }, user_metadata: { full_name: v.full_name, phone: v.phone || undefined },
  });
  if (cErr || !created.user) return { error: cErr?.message.includes('already') ? 'An account with this email already exists.' : 'Could not create the account.' };
  const userId = created.user.id;
  let photoPath: string | null = null;
  try {
    if (photo instanceof File && photo.size > 0) {
      photoPath = `${userId}/${randomUUID()}.${PHOTO_TYPES[photo.type]}`;
      const { error: uErr } = await service.storage.from('nutritionist-photos').upload(photoPath, photo, { contentType: photo.type, upsert: false });
      if (uErr) throw new Error('photo upload failed');
    }
    const supabase = await createClient();   // acting admin's session: permission re-checked in SQL and the audit log records them
    const { error } = await supabase.rpc('admin_create_nutritionist', {
      p_user_id: userId, p_category: v.category_id, p_qualifications: v.qualifications, p_years: v.years_experience,
      p_specializations: v.specializations, p_bio: v.bio || null, p_modes: v.modes, p_photo_path: photoPath,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    await service.auth.admin.deleteUser(userId);                       // roll back
    if (photoPath) await service.storage.from('nutritionist-photos').remove([photoPath]);
    return { error: `Could not create the nutritionist: ${(e as Error).message}` };
  }
  const { error: mailErr } = await service.auth.resetPasswordForEmail(v.email, { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` });
  revalidatePath('/admin/nutritionists');
  redirect(`/admin/nutritionists?created=${mailErr ? 'nomail' : '1'}`);
}

export async function changeCategoryAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('nutritionist_id')); const category = z.string().uuid().parse(fd.get('category_id'));
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_nutritionist_category', { p_nutritionist: id, p_category: category });
  if (error) redirect(`/admin/nutritionists?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin/nutritionists'); revalidatePath('/nutritionists');
}

export async function setStatusAction(fd: FormData): Promise<void> {
  const userId = z.string().uuid().parse(fd.get('user_id')); const status = z.enum(['active', 'deactivated']).parse(fd.get('status'));
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_user_status', { p_user: userId, p_status: status });
  if (error) redirect(`/admin/nutritionists?error=${encodeURIComponent(error.message)}`);
  if (isServiceRoleConfigured) await createServiceClient().auth.admin.updateUserById(userId, { ban_duration: status === 'active' ? 'none' : '876000h' });  // also revoke sign-in at the auth layer
  revalidatePath('/admin/nutritionists'); revalidatePath('/nutritionists');
}

const categorySchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(60), description: z.string().trim().max(500), fee: z.coerce.number().int().min(0).max(100_000_000) });
export async function updateCategoryAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = categorySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from('nutritionist_categories').update({ name: parsed.data.name, description: parsed.data.description || null, consultation_fee: parsed.data.fee }).eq('id', parsed.data.id).select('id');
  if (error || !data?.length) return { error: 'You do not have permission to change pricing, or the category no longer exists.' };
  revalidatePath('/admin/categories'); revalidatePath('/nutritionists'); revalidatePath('/');
  return { success: 'Saved. New bookings use this fee; existing bookings keep the price agreed at booking.' };
}

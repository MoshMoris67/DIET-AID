'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const schema = z.object({ id: z.string().uuid().optional().or(z.literal('')), name: z.string().trim().min(3).max(100), session_count: z.coerce.number().int().min(2).max(52), discount_percent: z.coerce.number().min(0).max(90), expiry_days: z.preprocess((v) => (v === '' || v == null ? null : Number(v)), z.number().int().min(1).max(3650).nullable()) });
export async function savePackageAction(fd: FormData): Promise<void> {
  const p = schema.safeParse(Object.fromEntries(fd)); if (!p.success) redirect(`/admin/packages?error=${encodeURIComponent('Check the name, sessions (2–52), discount (0–90) and expiry.')}`);
  const v = p.data; const row = { name: v.name, session_count: v.session_count, discount_percent: v.discount_percent, expiry_days: v.expiry_days, active: fd.get('active') === 'on' };
  const supabase = await createClient();
  const { data, error } = v.id ? await supabase.from('consultation_packages').update(row).eq('id', v.id).select('id') : await supabase.from('consultation_packages').insert(row).select('id');
  revalidatePath('/admin/packages'); revalidatePath('/nutritionists', 'layout');
  redirect(error || !data?.length ? `/admin/packages?error=${encodeURIComponent('Could not save (permission?).')}` : '/admin/packages?saved=1');
}

'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

const schema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone number').or(z.literal('')),
  date_of_birth: z.string().refine((v) => v === '' || (new Date(v) < new Date() && new Date(v) > new Date('1900-01-01')), 'Enter a valid date').or(z.literal('')),
  gender: z.enum(['female', 'male', 'other', 'prefer_not_to_say', '']),
  location: z.string().trim().max(160),
});
export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Please sign in again.' };
  const v = parsed.data;
  const { data, error } = await supabase.from('user_profiles').update({ full_name: v.full_name, phone: v.phone || null, date_of_birth: v.date_of_birth || null, gender: v.gender || null, location: v.location || null }).eq('id', user.id).select('id');
  if (error || !data?.length) return { error: 'Could not save your profile.' };
  revalidatePath('/', 'layout');
  return { success: 'Profile updated.' };
}

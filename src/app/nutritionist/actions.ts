'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

const schema = z.object({ bio: z.string().trim().max(2000), modes: z.array(z.enum(['online_video', 'telephone', 'physical'])).min(1, 'Choose at least one consultation type') });
export async function updateMyProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ bio: fd.get('bio') ?? '', modes: fd.getAll('modes') });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Please sign in again.' };
  const { data, error } = await supabase.from('nutritionists').update({ bio: parsed.data.bio || null, consultation_modes: parsed.data.modes }).eq('user_id', user.id).select('id');
  if (error || !data?.length) return { error: 'Could not save your profile.' };
  revalidatePath('/nutritionist/profile');
  return { success: 'Profile updated.' };
}

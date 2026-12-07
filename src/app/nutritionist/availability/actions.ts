'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { eatLocalToIso } from '@/lib/format';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

async function myId() {
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, id: null as string | null };
  const { data } = await supabase.from('nutritionists').select('id').eq('user_id', user.id).maybeSingle();
  return { supabase, id: data?.id ?? null };
}
const hours = z.object({ weekday: z.coerce.number().int().min(0).max(6), start_time: z.string().regex(/^\d{2}:\d{2}$/, 'Enter a start time'), end_time: z.string().regex(/^\d{2}:\d{2}$/, 'Enter an end time'), slot_minutes: z.coerce.number().int().min(5).max(120) })
  .refine((v) => v.end_time > v.start_time, { path: ['end_time'], message: 'End must be after start' });
export async function addHoursAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = hours.safeParse(Object.fromEntries(fd)); if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const { supabase, id } = await myId(); if (!id) return { error: 'No nutritionist profile found.' };
  const { error } = await supabase.from('nutritionist_availability').insert({ nutritionist_id: id, ...p.data });
  if (error) return { error: 'Could not save these hours.' };
  revalidatePath('/nutritionist/availability'); return { success: 'Working hours added.' };
}
export async function removeHoursAction(fd: FormData): Promise<void> {
  const { supabase } = await myId(); await supabase.from('nutritionist_availability').delete().eq('id', z.string().uuid().parse(fd.get('id')));
  revalidatePath('/nutritionist/availability');
}
const exc = z.object({ kind: z.enum(['break', 'blocked', 'leave']), starts: z.string().min(1, 'Choose a start'), ends: z.string().min(1, 'Choose an end'), reason: z.string().trim().max(200).optional() });
export async function addExceptionAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = exc.safeParse(Object.fromEntries(fd)); if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const s = eatLocalToIso(p.data.starts), e = eatLocalToIso(p.data.ends);
  if (!(new Date(e) > new Date(s))) return { fieldErrors: { ends: 'End must be after start' } };
  const { supabase, id } = await myId(); if (!id) return { error: 'No nutritionist profile found.' };
  const { error } = await supabase.from('availability_exceptions').insert({ nutritionist_id: id, kind: p.data.kind, starts_at: s, ends_at: e, reason: p.data.reason || null });
  if (error) return { error: 'Could not save this block.' };
  revalidatePath('/nutritionist/availability'); return { success: 'Saved. Customers can no longer book this period.' };
}
export async function removeExceptionAction(fd: FormData): Promise<void> {
  const { supabase } = await myId(); await supabase.from('availability_exceptions').delete().eq('id', z.string().uuid().parse(fd.get('id')));
  revalidatePath('/nutritionist/availability');
}

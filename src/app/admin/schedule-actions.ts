'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { eatLocalToIso } from '@/lib/format';

const uuid = z.string().uuid(); const err = (m: string) => `error=${encodeURIComponent(m)}`;
const go = (id: string, q: string) => redirect(`/admin/nutritionists/${id}/schedule?${q}`);

const hours = z.object({ nutritionist_id: uuid, weekday: z.coerce.number().int().min(0).max(6), start_time: z.string().regex(/^\d{2}:\d{2}$/), end_time: z.string().regex(/^\d{2}:\d{2}$/), slot_minutes: z.coerce.number().int().min(5).max(120) }).refine((v) => v.end_time > v.start_time, { path: ['end_time'] });
export async function adminAddHoursAction(fd: FormData): Promise<void> {
  const id = String(fd.get('nutritionist_id')); const p = hours.safeParse(Object.fromEntries(fd)); if (!p.success) go(id, err('Enter valid hours; the end must be after the start.'));
  const { error } = await (await createClient()).from('nutritionist_availability').insert(p.data!);        // RLS: nutritionists.manage required
  revalidatePath(`/admin/nutritionists/${id}/schedule`); go(id, error ? err('Not allowed to change this schedule.') : 'saved=1');
}
export async function adminRemoveHoursAction(fd: FormData): Promise<void> {
  const id = String(fd.get('nutritionist_id')); await (await createClient()).from('nutritionist_availability').delete().eq('id', uuid.parse(fd.get('id'))); revalidatePath(`/admin/nutritionists/${id}/schedule`); go(id, 'saved=1');
}
const exc = z.object({ nutritionist_id: uuid, kind: z.enum(['break', 'blocked', 'leave']), starts: z.string().min(1), ends: z.string().min(1), reason: z.string().trim().max(200).optional() });
export async function adminAddExceptionAction(fd: FormData): Promise<void> {
  const id = String(fd.get('nutritionist_id')); const p = exc.safeParse(Object.fromEntries(fd)); if (!p.success) go(id, err('Choose a type, start and end.'));
  const s = eatLocalToIso(p.data!.starts), e = eatLocalToIso(p.data!.ends); if (!(new Date(e) > new Date(s))) go(id, err('The end must be after the start.'));
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('availability_exceptions').insert({ nutritionist_id: p.data!.nutritionist_id, kind: p.data!.kind, starts_at: s, ends_at: e, reason: p.data!.reason || null, created_by: user?.id });
  revalidatePath(`/admin/nutritionists/${id}/schedule`); go(id, error ? err('Not allowed to change this schedule.') : 'saved=1');
}
export async function adminRemoveExceptionAction(fd: FormData): Promise<void> {
  const id = String(fd.get('nutritionist_id')); await (await createClient()).from('availability_exceptions').delete().eq('id', uuid.parse(fd.get('id'))); revalidatePath(`/admin/nutritionists/${id}/schedule`); go(id, 'saved=1');
}

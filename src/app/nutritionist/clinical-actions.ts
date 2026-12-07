'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const uuid = z.string().uuid();
const back = (path: string, q: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}${q}`);
const msg = (e: { message: string } | null) => (e?.message.includes('not_started') ? 'This consultation has not started yet.' : e?.message.includes('not_open') ? 'This consultation is already closed.' : e?.message.includes('does not match') ? 'That appointment does not belong to this customer.' : 'Could not save. Please check your entries and try again.');
const txt = (fd: FormData, k: string, max = 4000) => String(fd.get(k) ?? '').trim().slice(0, max);

export async function saveNotesAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('appointment_id')); const path = `/nutritionist/consultations/${id}`;
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('customer_id,nutritionist_id').eq('id', id).maybeSingle();
  if (!a) back(path, 'error=Appointment not found');
  const { error } = await supabase.from('consultation_notes').upsert({ appointment_id: id, customer_id: a!.customer_id, nutritionist_id: a!.nutritionist_id, private_notes: txt(fd, 'private_notes') || null, recommendations: txt(fd, 'recommendations') || null, follow_up_instructions: txt(fd, 'follow_up_instructions') || null }, { onConflict: 'appointment_id' });
  revalidatePath(path); back(path, error ? `error=${encodeURIComponent(msg(error))}` : 'saved=notes');
}

export async function finishConsultationAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('appointment_id')); const ov = z.enum(['completed', 'no_show']).safeParse(fd.get('outcome')); const path = `/nutritionist/consultations/${id}`; if (!ov.success) back(path, `error=${encodeURIComponent('Choose an outcome.')}`); const outcome = ov.data!;
  const { error } = await (await createClient()).rpc('finish_consultation', { p_id: id, p_outcome: outcome });
  revalidatePath(path); back(path, error ? `error=${encodeURIComponent(msg(error))}` : `saved=${outcome}`);
}

export async function saveReportAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('appointment_id')); const iv = z.enum(['save', 'submit']).safeParse(fd.get('intent')); if (!iv.success) back(`/nutritionist/consultations/${id}`, `error=${encodeURIComponent('Choose Save draft or Submit.')}`); const intent = iv.data!; const path = `/nutritionist/consultations/${id}`;
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('customer_id,nutritionist_id').eq('id', id).maybeSingle();
  if (!a) back(path, 'error=Appointment not found');
  const mp = txt(fd, 'meal_plan_id', 40);
  const content = { assessment_findings: txt(fd, 'assessment_findings'), observations: txt(fd, 'observations'), recommendations: txt(fd, 'recommendations'), goals: txt(fd, 'goals'), follow_up: txt(fd, 'follow_up'), ...(uuid.safeParse(mp).success ? { meal_plan_id: mp } : {}) };
  if (intent === 'submit' && (!content.observations || !content.recommendations)) back(path, `error=${encodeURIComponent('Observations and recommendations are required before submitting.')}`);
  const { data: existing } = await supabase.from('consultation_reports').select('id,status').eq('appointment_id', id).maybeSingle();
  let error: { message: string } | null = null;
  if (!existing) {
    const r = await supabase.from('consultation_reports').insert({ appointment_id: id, customer_id: a!.customer_id, nutritionist_id: a!.nutritionist_id, content }).select('id').single(); error = r.error;
    if (!error && intent === 'submit') error = (await supabase.from('consultation_reports').update({ status: 'submitted' }).eq('id', r.data!.id)).error;
  } else if (['draft', 'returned'].includes(existing.status)) {
    const status = intent === 'submit' ? 'submitted' : 'draft';
    const r = await supabase.from('consultation_reports').update({ content, status }).eq('id', existing.id).select('id'); error = r.error ?? (r.data?.length ? null : { message: 'locked' });
  } else back(path, `error=${encodeURIComponent('This report is awaiting review or already approved and cannot be edited.')}`);
  revalidatePath(path); revalidatePath('/nutritionist/reports'); back(path, error ? `error=${encodeURIComponent(msg(error))}` : intent === 'submit' ? 'saved=submitted' : 'saved=draft');
}

const num = (fd: FormData, k: string) => { const v = String(fd.get(k) ?? '').trim(); return v === '' ? null : Number(v); };
export async function addProgressAction(fd: FormData): Promise<void> {
  const customer = uuid.parse(fd.get('customer_id')); const path = String(fd.get('return_to') ?? '/account/progress');
  if (!/^\/(account|nutritionist)\/[A-Za-z0-9/_-]+$/.test(path)) redirect('/');
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (!user) redirect('/login');
  const w = num(fd, 'weight_kg'), h = num(fd, 'height_cm'); const date = txt(fd, 'recorded_on', 10) || new Date().toISOString().slice(0, 10);
  const meas: Record<string, number> = {}; for (const k of ['waist_cm', 'hip_cm', 'chest_cm']) { const v = num(fd, k); if (v !== null && Number.isFinite(v) && v > 0 && v < 400) meas[k] = v; }
  if ((w !== null && (!(w >= 10 && w <= 400))) || (h !== null && (!(h >= 50 && h <= 260))) || (w === null && h === null && !Object.keys(meas).length)) back(path, `error=${encodeURIComponent('Enter at least one valid measurement.')}`);
  const { error } = await supabase.from('progress_records').insert({ customer_id: customer, recorded_on: date, weight_kg: w, height_cm: h, measurements: meas, goal: txt(fd, 'goal', 300) || null, observation: txt(fd, 'observation', 1000) || null, recorded_by: user.id });
  revalidatePath(path); back(path, error ? `error=${encodeURIComponent('Could not save the measurement.')}` : 'saved=progress');
}

const plan = z.object({ customer_id: uuid, appointment_id: uuid.optional().or(z.literal('')), title: z.string().trim().min(2).max(120), start_date: z.string().optional(), end_date: z.string().optional(), goals: z.string().trim().max(1500).optional(), dietary_instructions: z.string().trim().max(2000).optional(), recommendations: z.string().trim().max(2000).optional() });
export async function createMealPlanAction(fd: FormData): Promise<void> {
  const p = plan.safeParse(Object.fromEntries(fd)); if (!p.success) back('/nutritionist/meal-plans/new', `error=${encodeURIComponent('Please give the plan a title and choose a customer.')}`);
  const v = p.data!; const supabase = await createClient();
  const { data: me } = await supabase.from('nutritionists').select('id').maybeSingle();
  const { data, error } = await supabase.from('meal_plans').insert({ customer_id: v.customer_id, nutritionist_id: me!.id, appointment_id: v.appointment_id || null, title: v.title, start_date: v.start_date || null, end_date: v.end_date || null, goals: v.goals || null, dietary_instructions: v.dietary_instructions || null, recommendations: v.recommendations || null }).select('id').single();
  if (error || !data) back('/nutritionist/meal-plans/new', `error=${encodeURIComponent(msg(error))}`);
  redirect(`/nutritionist/meal-plans/${data!.id}?saved=created`);
}
export async function updateMealPlanAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); const path = `/nutritionist/meal-plans/${id}`; const supabase = await createClient();
  const { data, error } = await supabase.from('meal_plans').update({ title: txt(fd, 'title', 120) || 'Meal plan', start_date: txt(fd, 'start_date', 10) || null, end_date: txt(fd, 'end_date', 10) || null, goals: txt(fd, 'goals', 1500) || null, dietary_instructions: txt(fd, 'dietary_instructions', 2000) || null, recommendations: txt(fd, 'recommendations', 2000) || null }).eq('id', id).select('id');
  revalidatePath(path); back(path, error || !data?.length ? 'error=Could not save the plan.' : 'saved=plan');
}
export async function setPlanStatusAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); const path = `/nutritionist/meal-plans/${id}`; const st = z.enum(['draft', 'active', 'completed', 'archived']).safeParse(fd.get('status')); if (!st.success) back(path, `error=${encodeURIComponent('Choose a valid status.')}`); const status = st.data!; const supabase = await createClient();
  if (status === 'active') { const { count } = await supabase.from('meal_plan_items').select('id', { count: 'exact', head: true }).eq('meal_plan_id', id); if (!count) back(path, `error=${encodeURIComponent('Add at least one meal before publishing.')}`); }
  await supabase.from('meal_plans').update({ status }).eq('id', id); revalidatePath(path); back(path, `saved=status-${status}`);
}
const item = z.object({ meal_plan_id: uuid, day_index: z.coerce.number().int().min(1).max(366), meal_type: z.enum(['breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'evening_snack', 'other']), food_items: z.string().trim().min(2).max(500), portion: z.string().trim().max(120).optional(), notes: z.string().trim().max(300).optional() });
export async function addMealItemAction(fd: FormData): Promise<void> {
  const p = item.safeParse(Object.fromEntries(fd)); const id = String(fd.get('meal_plan_id')); const path = `/nutritionist/meal-plans/${id}`;
  if (!p.success) back(path, `error=${encodeURIComponent('Enter the day, meal and foods.')}`);
  const { error } = await (await createClient()).from('meal_plan_items').insert({ ...p.data!, portion: p.data!.portion || null, notes: p.data!.notes || null });
  revalidatePath(path); back(path, error ? 'error=Could not add the meal.' : `saved=item&day=${p.data!.day_index}`);
}
export async function deleteMealItemAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('id')); const plan = uuid.parse(fd.get('meal_plan_id'));
  await (await createClient()).from('meal_plan_items').delete().eq('id', id); revalidatePath(`/nutritionist/meal-plans/${plan}`); redirect(`/nutritionist/meal-plans/${plan}`);
}

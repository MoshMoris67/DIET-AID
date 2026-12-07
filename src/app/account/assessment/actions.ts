'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { fieldErrors, safeNext, type FormState } from '@/lib/validation/auth';

const num = (min: number, max: number, label: string) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number({ invalid_type_error: `Enter ${label}` }).min(min, `${label} looks too low`).max(max, `${label} looks too high`));
const schema = z.object({
  weight_kg: num(10, 400, 'your weight in kg'), height_cm: num(50, 260, 'your height in cm'),
  activity_level: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active'], { errorMap: () => ({ message: 'Choose your activity level' }) }),
  health_goals: z.string().trim().min(3, 'Tell us your health goals').max(1500),
  dietary_preferences: z.string().trim().max(300).optional(), allergies: z.string().trim().max(500).optional(),
  dietary_habits: z.string().trim().max(1500).optional(), medical_history: z.string().trim().max(2000).optional(),
  lifestyle: z.string().trim().max(1500).optional(), notes: z.string().trim().max(1500).optional(), next: z.string().optional(),
});
const TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

export async function saveAssessmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data; const file = fd.get('document');
  if (file instanceof File && file.size > 0) {
    if (!TYPES.includes(file.type)) return { fieldErrors: { document: 'Upload a PDF, JPG or PNG' } };
    if (file.size > 10 * 1024 * 1024) return { fieldErrors: { document: 'File must be under 10 MB' } };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Please sign in again.' };
  const { data: a, error } = await supabase.from('nutrition_assessments').insert({
    customer_id: user.id, weight_kg: v.weight_kg, height_cm: v.height_cm, activity_level: v.activity_level, health_goals: v.health_goals,
    dietary_preferences: (v.dietary_preferences ?? '').split(',').map((s) => s.trim()).filter(Boolean), allergies: v.allergies || null,
    dietary_habits: v.dietary_habits || null, medical_history: v.medical_history || null, lifestyle: v.lifestyle || null, notes: v.notes || null,
  }).select('id').single();
  if (error || !a) return { error: 'Could not save your assessment. Please try again.' };
  if (file instanceof File && file.size > 0) {
    const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
    const path = `${user.id}/${a.id}/${randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('assessment-documents').upload(path, file, { contentType: file.type });
    if (upErr) return { error: 'Your assessment was saved, but the document upload failed. You can add it in your next assessment.' };
    await supabase.from('assessment_documents').insert({ assessment_id: a.id, customer_id: user.id, storage_path: path, file_name: file.name.slice(0, 120), mime_type: file.type, size_bytes: file.size });
  }
  redirect(safeNext(v.next) ?? '/account?assessment=saved');
}

'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { hasPermission } from '@/lib/auth/session';
import { isServiceRoleConfigured } from '@/lib/env';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

export async function adminCancelAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id'));
  const supabase = await createClient();
  await supabase.rpc('cancel_appointment', { p_id: id, p_reason: 'Cancelled by administrator' });   // DB re-checks appointments.manage
  revalidatePath('/admin/appointments');
}

/** Refund workflow: request → approve → processed (marked after the money is actually returned via the provider dashboard). */
export async function refundDecisionAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id')); const to = z.enum(['approved', 'rejected', 'processed']).parse(fd.get('to'));
  const ref = String(fd.get('provider_reference') ?? '').slice(0, 120);
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user || !(await hasPermission('refunds.manage')) || !isServiceRoleConfigured) return;
  const svc = createServiceClient();
  const { data: cur } = await svc.from('refunds').select('status,payment_id,amount').eq('id', id).single();
  const allowed: Record<string, string[]> = { requested: ['approved', 'rejected'], approved: ['processed', 'rejected'] };
  if (!cur || !allowed[cur.status]?.includes(to)) return;
  await svc.from('refunds').update({ status: to, approved_by: to === 'approved' ? user.id : undefined, provider_reference: ref || undefined, processed_at: to === 'processed' ? new Date().toISOString() : undefined }).eq('id', id);
  if (to === 'processed') {
    const { data: all } = await svc.from('refunds').select('amount').eq('payment_id', cur.payment_id).eq('status', 'processed');
    const { data: pay } = await svc.from('payments').select('amount').eq('id', cur.payment_id).single();
    const total = (all ?? []).reduce((s, r) => s + Number(r.amount), 0);
    if (pay) await svc.from('payments').update({ status: total >= Number(pay.amount) ? 'refunded' : 'partially_refunded' }).eq('id', cur.payment_id);
  }
  await svc.rpc('write_audit', { p_actor: user.id, p_action: `refund_${to}`, p_entity: 'refunds', p_entity_id: id, p_meta: { amount: cur.amount } });
  revalidatePath('/admin/refunds'); revalidatePath('/admin/payments');
}

const NUM: Record<string, [number, number, string]> = {
  'booking.deposit_percent': [1, 100, 'Deposit %'], 'booking.cancellation_window_hours': [0, 720, 'Free cancellation / rescheduling window (hours)'], 'booking.hold_minutes': [5, 240, 'Slot hold while paying (minutes)'],
  'booking.reminder_lead_minutes': [5, 1440, 'Email reminder lead time (minutes)'], 'booking.min_notice_minutes': [0, 10080, 'Minimum booking notice (minutes)'], 'booking.balance_due_hours': [1, 720, 'Balance due window (hours before)'],
};
export async function updateSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  if (!(await hasPermission('settings.manage'))) return { error: 'You do not have permission to change settings.' };
  for (const [k, [min, max, label]] of Object.entries(NUM)) {
    const v = Number(fd.get(k)); if (!Number.isFinite(v) || v < min || v > max) return { fieldErrors: { [k]: `${label}: enter a number from ${min} to ${max}` } };
    const { error } = await supabase.from('business_settings').update({ value: v }).eq('key', k); if (error) return { error: 'Could not save settings.' };
  }
  revalidatePath('/admin/settings'); return { success: 'Settings saved. They apply to new bookings immediately; existing bookings keep their agreed terms.' };
}
const svcSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(80), duration_minutes: z.coerce.number().int().min(10).max(240) });
export async function updateServiceAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = svcSchema.safeParse(Object.fromEntries(fd)); if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from('consultation_services').update({ name: p.data.name, duration_minutes: p.data.duration_minutes }).eq('id', p.data.id).select('id');
  if (error || !data?.length) return { error: 'You do not have permission to change services.' };
  revalidatePath('/admin/settings'); return { success: 'Saved.' };
}

export async function reviewReportAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id')); const dec = z.enum(['approved', 'returned']).safeParse(fd.get('decision')); if (!dec.success) redirect(`/admin/reports/${id}?error=${encodeURIComponent('Choose approve or return.')}`); const decision = dec.data!; const reason = String(fd.get('reason') ?? '').trim().slice(0, 1000);
  const path = `/admin/reports/${id}`;
  if (decision === 'returned' && !reason) { redirect(`${path}?error=${encodeURIComponent('Give the nutritionist a reason for returning the report.')}`); }
  const supabase = await createClient();
  const { data, error } = await supabase.from('consultation_reports').update(decision === 'returned' ? { status: 'returned', return_reason: reason } : { status: 'approved' }).eq('id', id).eq('status', 'submitted').select('id');   // DB trigger + RLS require reports.approve
  revalidatePath('/admin/reports');
  redirect(error || !data?.length ? `${path}?error=${encodeURIComponent('Could not update. The report may already be reviewed, or you lack permission.')}` : `/admin/reports?done=${decision}`);
}

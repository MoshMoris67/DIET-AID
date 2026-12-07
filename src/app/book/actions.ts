'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, siteUrl } from '@/lib/env';
import { isPesapalConfigured, submitOrder } from '@/lib/payments/pesapal';
import { friendlyBookingError } from '@/lib/booking-errors';
import { fieldErrors, type FormState } from '@/lib/validation/auth';
import { getSessionUser } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';

const schema = z.object({
  nutritionist_id: z.string().uuid(), service_id: z.string().uuid(),
  mode: z.enum(['online_video', 'telephone', 'physical']),
  starts_at: z.string().min(1, 'Choose a time slot'),
  phone: z.string().trim().max(30).optional(), notes: z.string().trim().max(500).optional(),
  location_choice: z.string().optional(), address: z.string().trim().max(300).optional(), directions: z.string().trim().max(300).optional(),
});

/** Sends the customer to Pesapal to pay for a payment row created by create_payment_for_appointment. */
export async function startPesapalCheckout(opts: { appointmentId: string; kind: 'consultation_deposit' | 'consultation_balance'; description: string }): Promise<{ redirectUrl?: string; error?: string }> {
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) return { error: 'Please sign in again.' };
  const { data: rows, error } = await supabase.rpc('create_payment_for_appointment', { p_appointment: opts.appointmentId, p_kind: opts.kind });
  const p = rows?.[0];
  if (error || !p) return { error: friendlyBookingError(error?.message) };
  const svc = createServiceClient();
  try {
    const { data: prof } = await supabase.from('user_profiles').select('phone').eq('id', user.id).maybeSingle();
    const order = await submitOrder({ reference: p.reference, amount: Number(p.amount), currency: p.currency, description: opts.description,
      callbackUrl: `${siteUrl}/payments/pesapal/callback`, customer: { email: user.email, phone: prof?.phone, name: user.fullName } });
    await svc.from('payments').update({ provider_reference: order.orderTrackingId }).eq('id', p.payment_id);
    return { redirectUrl: order.redirectUrl };
  } catch {
    await svc.from('payments').update({ status: 'failed' }).eq('id', p.payment_id).eq('status', 'pending');
    return { error: 'We could not reach the payment provider. Nothing was charged. Please try again.' };
  }
}

export async function bookAndPayAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (!isPesapalConfigured() || !isServiceRoleConfigured || !process.env.PESAPAL_IPN_ID) {
    return { error: 'Online payments are not available yet, so we have not reserved a slot. Please try again later.' };   // never hold a slot we cannot collect a deposit for
  }
  const supabase = await createClient();
  let location: Record<string, string> | null = null;
  if (v.mode === 'physical') {
    if (v.location_choice && v.location_choice !== 'custom') {
      const { data: loc } = await supabase.from('predefined_locations').select('id,name,address,directions,contact_details,instructions').eq('id', v.location_choice).eq('active', true).maybeSingle();
      if (loc) location = { predefined_location_id: loc.id, name: loc.name, address: loc.address, directions: loc.directions ?? '', contact_details: loc.contact_details ?? '', instructions: loc.instructions ?? '' };
    } else if (v.address) location = { name: 'Customer-entered address', address: v.address, directions: v.directions ?? '' };
    if (!location) return { fieldErrors: { address: 'Enter your meeting address or choose a location' } };
  }
  const { data: apptId, error } = await supabase.rpc('book_appointment', {
    p_nutritionist: v.nutritionist_id, p_service: v.service_id, p_mode: v.mode, p_starts_at: v.starts_at,
    p_contact_phone: v.phone ?? null, p_notes: v.notes ?? null, p_location: location as never,
  });
  if (error || !apptId) {
    if (error?.message.includes('assessment_required')) redirect(`/account/assessment?next=${encodeURIComponent(`/book/${v.nutritionist_id}`)}`);
    return { error: friendlyBookingError(error?.message) };
  }
  const { data: cartRow } = await supabase.from('carts').select('id').maybeSingle();
  if (cartRow) { const { count } = await supabase.from('cart_items').select('product_id', { count: 'exact', head: true }).eq('cart_id', cartRow.id); if (count) redirect(`/checkout?appointment=${apptId}`); }   // combined checkout
  const { data: appt } = await supabase.from('appointments').select('starts_at,deposit_minor,currency').eq('id', apptId).single();
  const res = await startPesapalCheckout({ appointmentId: apptId, kind: 'consultation_deposit', description: `Consultation deposit ${appt ? formatDateTime(appt.starts_at) : ''}` });
  if (res.error || !res.redirectUrl) {
    await supabase.rpc('cancel_appointment', { p_id: apptId, p_reason: 'Payment could not be started' });   // release the hold
    return { error: res.error ?? 'Could not start payment.' };
  }
  void formatMoney;
  redirect(res.redirectUrl);
}

export async function payBalanceAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('appointment_id'));
  if (!isPesapalConfigured() || !isServiceRoleConfigured) redirect(`/account/appointments/${id}?payment=unavailable`);
  const res = await startPesapalCheckout({ appointmentId: id, kind: 'consultation_balance', description: 'Consultation balance' });
  if (!res.redirectUrl) redirect(`/account/appointments/${id}?payment=error`);
  redirect(res.redirectUrl);
}

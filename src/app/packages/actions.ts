'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getSessionUser } from '@/lib/auth/session';
import { startPesapalForPayment, paymentsReady } from '@/lib/payments/start';
import { friendlyBookingError } from '@/lib/booking-errors';
import { fieldErrors, type FormState } from '@/lib/validation/auth';

const uuid = z.string().uuid();
async function pay(cpId: string, back: string): Promise<never> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc('create_package_payment', { p_customer_package: cpId }); const p = rows?.[0];
  if (error || !p) redirect(`${back}${back.includes('?') ? '&' : '?'}error=${encodeURIComponent(friendlyBookingError(error?.message))}`);
  const res = await startPesapalForPayment({ paymentId: p!.payment_id, reference: p!.reference, amount: Number(p!.amount), currency: p!.currency, description: 'Consultation package' });
  if (!res.redirectUrl) redirect(`${back}${back.includes('?') ? '&' : '?'}error=${encodeURIComponent(res.error ?? 'Could not start the payment.')}`);
  redirect(res.redirectUrl!);
}

export async function buyPackageAction(fd: FormData): Promise<void> {
  const pkg = uuid.parse(fd.get('package_id')); const nid = uuid.parse(fd.get('nutritionist_id')); const back = `/nutritionists/${nid}`;
  const user = await getSessionUser(); if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!paymentsReady()) redirect(`${back}?error=${encodeURIComponent('Online payments are not available yet.')}`);
  const { data: cp, error } = await (await createClient()).rpc('purchase_package', { p_package: pkg, p_nutritionist: nid });
  if (error || !cp) redirect(`${back}?error=${encodeURIComponent(friendlyBookingError(error?.message))}`);
  return pay(cp!, back);
}
export async function payPackageAction(fd: FormData): Promise<void> {
  const id = uuid.parse(fd.get('customer_package_id'));
  if (!paymentsReady()) redirect(`/account/packages?error=${encodeURIComponent('Online payments are not available yet.')}`);
  return pay(id, '/account/packages');
}

const schema = z.object({ package_id: uuid, nutritionist_id: uuid, service_id: uuid, mode: z.enum(['online_video', 'telephone', 'physical']), starts_at: z.string().min(1, 'Choose a time slot'),
  phone: z.string().trim().max(30).optional(), notes: z.string().trim().max(500).optional(), location_choice: z.string().optional(), address: z.string().trim().max(300).optional(), directions: z.string().trim().max(300).optional() });
export async function bookWithPackageAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = schema.safeParse(Object.fromEntries(fd)); if (!p.success) return { fieldErrors: fieldErrors(p.error) };
  const v = p.data; const supabase = await createClient(); let location: Record<string, string> | null = null;
  if (v.mode === 'physical') {
    if (v.location_choice && v.location_choice !== 'custom') {
      const { data: l } = await supabase.from('predefined_locations').select('id,name,address,directions,contact_details,instructions').eq('id', v.location_choice).eq('active', true).maybeSingle();
      if (l) location = { predefined_location_id: l.id, name: l.name, address: l.address, directions: l.directions ?? '', contact_details: l.contact_details ?? '', instructions: l.instructions ?? '' };
    } else if (v.address) location = { name: 'Customer-entered address', address: v.address, directions: v.directions ?? '' };
    if (!location) return { fieldErrors: { address: 'Enter your meeting address or choose a location' } };
  }
  const { data: id, error } = await supabase.rpc('book_appointment_with_package', { p_cp: v.package_id, p_service: v.service_id, p_mode: v.mode, p_starts_at: v.starts_at, p_contact_phone: v.phone ?? null, p_notes: v.notes ?? null, p_location: location as never });
  if (error || !id) {
    if (error?.message.includes('assessment_required')) redirect(`/account/assessment?next=${encodeURIComponent(`/book/${v.nutritionist_id}?package=${v.package_id}`)}`);
    return { error: friendlyBookingError(error?.message) };
  }
  redirect(`/account/appointments/${id}?booked=package`);
}

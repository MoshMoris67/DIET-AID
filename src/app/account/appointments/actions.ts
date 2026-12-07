'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { friendlyBookingError } from '@/lib/booking-errors';

export async function cancelAppointmentAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id')); const reason = String(fd.get('reason') ?? '').slice(0, 300);
  const supabase = await createClient();
  const { error } = await supabase.rpc('cancel_appointment', { p_id: id, p_reason: reason });
  revalidatePath('/account/appointments');
  redirect(`/account/appointments/${id}?${error ? `error=${encodeURIComponent(friendlyBookingError(error.message))}` : 'cancelled=1'}`);
}
export async function rescheduleAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id')); const start = String(fd.get('starts_at') ?? '');
  if (!start) redirect(`/account/appointments/${id}/reschedule?error=${encodeURIComponent('Choose a new time')}`);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('reschedule_appointment', { p_id: id, p_new_start: start });
  if (error || !data) redirect(`/account/appointments/${id}/reschedule?error=${encodeURIComponent(friendlyBookingError(error?.message))}`);
  revalidatePath('/account/appointments');
  redirect(`/account/appointments/${data}?rescheduled=1`);
}

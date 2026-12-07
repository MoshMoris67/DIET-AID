import { notFound, redirect } from 'next/navigation';
import { Alert, Button, ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDate, formatDateTime, formatTime, todayInTz } from '@/lib/format';
import { rescheduleAction } from '../../actions';
export const metadata = { title: 'Reschedule' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ date?: string; error?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const user = await requireRole(['customer'], `/account/appointments/${id}/reschedule`);
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('id,status,starts_at,nutritionist_id,service_id').eq('id', id).eq('customer_id', user.id).maybeSingle();
  if (!a) notFound(); if (!['confirmed', 'balance_due'].includes(a.status)) redirect(`/account/appointments/${id}`);
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date >= todayInTz() ? sp.date : null;
  const { data: slots } = date ? await supabase.rpc('get_available_slots', { p_nutritionist: a.nutritionist_id, p_service: a.service_id, p_date: date }) : { data: null };
  return (<><PageHeader title="Reschedule" description={`Currently ${formatDateTime(a.starts_at)}. Your payments move with the appointment.`} />
    {sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    <form method="get" className="mb-6 flex max-w-md items-end gap-3"><div className="flex-1"><label className="label" htmlFor="date">New date</label><input id="date" name="date" type="date" min={todayInTz()} defaultValue={date ?? ''} className="input" required /></div><Button type="submit">Show times</Button></form>
    {date && (slots?.length ? <form action={rescheduleAction}><input type="hidden" name="id" value={id} />
      <p className="label">{formatDate(slots[0]!.slot_start)} (East Africa Time)</p>
      <div className="grid max-w-2xl grid-cols-3 gap-2 sm:grid-cols-5">{slots.map((s: { slot_start: string }) => <label key={s.slot_start} className="cursor-pointer rounded-lg border border-line bg-white px-2 py-2 text-center text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white"><input type="radio" name="starts_at" value={s.slot_start} className="sr-only" required />{formatTime(s.slot_start)}</label>)}</div>
      <div className="mt-5 flex gap-3"><Button type="submit">Confirm new time</Button><ButtonLink href={`/account/appointments/${id}`} variant="ghost">Keep current time</ButtonLink></div></form>
      : <EmptyState title="No times available on this date">Try another date.</EmptyState>)}</>);
}

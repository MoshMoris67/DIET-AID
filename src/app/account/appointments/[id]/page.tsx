import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Alert, Button, Card, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
import { cancelAppointmentAction } from '../actions';
import { payBalanceAction } from '@/app/book/actions';
export const metadata = { title: 'Appointment' };

const BANNERS: Record<string, [Parameters<typeof Alert>[0]['tone'], string]> = {
  paid: ['success', 'Payment verified. Thank you — your booking is confirmed.'], pending: ['info', 'Your payment is still being processed. This page updates once the provider confirms it; you do not need to pay again.'],
  failed: ['error', 'The payment did not go through. Nothing was charged. You can try again while your slot is held.'], review: ['warning', 'We received your payment but it needs a manual check by our team. We will contact you.'],
  unavailable: ['warning', 'Online payments are not available right now.'], error: ['error', 'Could not start the payment. Please try again.'],
};
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params; const sp = await searchParams;
  const user = await requireRole(['customer'], `/account/appointments/${id}`);
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('*').eq('id', id).eq('customer_id', user.id).maybeSingle();
  if (!a) notFound();
  const [{ data: bal }, { data: loc }, { data: n }, { data: orig }, { data: win }] = await Promise.all([
    supabase.from('appointment_balances').select('paid_minor,balance_minor').eq('appointment_id', id).maybeSingle(),
    supabase.from('appointment_locations').select('name,address,directions,instructions').eq('appointment_id', id).maybeSingle(),
    supabase.from('public_nutritionists').select('full_name').eq('id', a.nutritionist_id).maybeSingle(),
    a.rescheduled_from_id ? supabase.from('appointments').select('id,starts_at').eq('id', a.rescheduled_from_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('business_settings').select('value').eq('key', 'booking.cancellation_window_hours').maybeSingle(),
  ]);
  const hours = Number(win?.value ?? 24);
  const live = ['pending_payment', 'confirmed', 'balance_due'].includes(a.status);
  const payable = !a.package_id && ['confirmed', 'balance_due'].includes(a.status) && (bal?.balance_minor ?? 0) > 0;
  const beforeWindow = new Date(a.starts_at).getTime() - Date.now() >= hours * 3600_000;
  const banner = sp.payment ? BANNERS[sp.payment] : null;
  return (<>
    <PageHeader title="Appointment" description={a.reference} actions={<StatusBadge status={a.status} />} />
    <div className="mb-4 space-y-3">
      {banner && <Alert tone={banner[0]}>{banner[1]}</Alert>}
      {sp.booked && <Alert tone="success">Session booked from your package and confirmed.</Alert>}
      {sp.cancelled && <Alert tone="success">Appointment cancelled. If you had paid, a refund request has been raised for review.</Alert>}
      {sp.rescheduled && <Alert tone="success">Appointment rescheduled. Your payments moved with it.</Alert>}
      {sp.error && <Alert tone="error">{sp.error}</Alert>}
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><h2 className="font-semibold">Details</h2><dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-ink-muted">When</dt><dd className="font-medium">{formatDateTime(a.starts_at)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Nutritionist</dt><dd>{n?.full_name ?? '—'}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Type</dt><dd>{MODE_LABEL[a.mode]} · {a.duration_minutes} min</dd></div>
        {a.mode === 'telephone' && <div className="flex justify-between"><dt className="text-ink-muted">We will call</dt><dd>{a.contact_phone}</dd></div>}
        {loc && <div className="flex justify-between gap-4"><dt className="text-ink-muted">Location</dt><dd className="text-right">{loc.name && <span className="block font-medium">{loc.name}</span>}{loc.address}{loc.directions && <span className="block text-xs text-ink-muted">{loc.directions}</span>}</dd></div>}
        {orig && <div className="flex justify-between"><dt className="text-ink-muted">Rescheduled from</dt><dd><Link className="text-brand underline" href={`/account/appointments/${orig.id}`}>{formatDateTime(orig.starts_at)}</Link></dd></div>}</dl></Card>
      {a.package_id ? <Card><h2 className="font-semibold">Payment</h2><p className="mt-3 text-sm">This session is covered by your consultation package, so nothing is due.</p><Link href="/account/packages" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">View my packages →</Link></Card> : <Card><h2 className="font-semibold">Payment</h2><dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-ink-muted">Consultation fee (agreed at booking)</dt><dd>{formatMoney(a.price_minor, a.currency)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Deposit ({Number(a.deposit_percent)}%)</dt><dd>{formatMoney(a.deposit_minor, a.currency)}</dd></div>
        <div className="flex justify-between"><dt className="text-ink-muted">Paid so far</dt><dd>{formatMoney(bal?.paid_minor ?? 0, a.currency)}</dd></div>
        <div className="flex justify-between font-semibold"><dt>Outstanding balance</dt><dd>{formatMoney(a.status === 'pending_payment' ? a.price_minor : bal?.balance_minor ?? 0, a.currency)}</dd></div></dl>
        {payable && <form action={payBalanceAction} className="mt-4"><input type="hidden" name="appointment_id" value={a.id} /><Button type="submit" className="w-full">Pay balance {formatMoney(bal?.balance_minor, a.currency)}</Button></form>}
        <Link href="/account/payments" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">Payments &amp; receipts →</Link></Card>}
    </div>
    {a.mode === 'online_video' && ['confirmed', 'balance_due'].includes(a.status) && <Card className="mb-5"><h2 className="font-semibold">Video consultation</h2><p className="mt-1 text-sm text-ink-muted">The room opens a few minutes before your appointment. The remaining balance must be paid first.</p><Link href={`/consultation/${a.id}`} className="mt-3 inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep">Join video consultation</Link></Card>}
    {live && a.status !== 'pending_payment' && (
      <Card className="mt-5"><h2 className="font-semibold">Change or cancel</h2>
        <p className="mt-1 text-sm text-ink-muted">Free of charge up to {hours} hours before the appointment.</p>
        {beforeWindow ? (<div className="mt-4 flex flex-wrap items-start gap-4">
          <Link href={`/account/appointments/${a.id}/reschedule`} className="rounded-lg border border-brand/40 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft">Reschedule</Link>
          <form action={cancelAppointmentAction} className="flex flex-1 flex-wrap gap-2"><input type="hidden" name="id" value={a.id} /><input name="reason" placeholder="Reason (optional)" className="input max-w-xs" aria-label="Cancellation reason" /><Button variant="danger" type="submit">Cancel appointment</Button></form></div>)
          : <div className="mt-3"><Alert tone="warning">This is inside the {hours}-hour window, so it can no longer be changed online. Please contact Diet Aid support.</Alert></div>}</Card>)}
    {a.status === 'pending_payment' && <Card className="mt-5"><p className="text-sm text-ink-muted">Awaiting your deposit. The slot is held for a short time and released automatically if payment is not completed.</p>
      <form action={cancelAppointmentAction} className="mt-3"><input type="hidden" name="id" value={a.id} /><Button variant="ghost" type="submit">Release this slot</Button></form></Card>}
  </>);
}

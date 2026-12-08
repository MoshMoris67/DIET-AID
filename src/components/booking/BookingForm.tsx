'use client';
import { useActionState, useState } from 'react';
import { Alert, Button, Card, EmptyState, Field } from '@/components/ui';
import { bookAndPayAction } from '@/app/book/actions';
import { bookWithPackageAction } from '@/app/packages/actions';
import { formatDate, formatMoney, formatTime } from '@/lib/format';

type Props = { nutritionistId: string; serviceId: string; mode: string; serviceName: string; minutes: number; date: string; slots: { slot_start: string; slot_end: string }[];
  locations: { id: string; name: string; address: string }[]; defaultPhone: string; fee: number; deposit: number; depositPct: number; currency: string; disabled: boolean; pkg?: { id: string; remaining: number } | null };

export function BookingForm(p: Props) {
  const [state, action, pending] = useActionState(p.pkg ? bookWithPackageAction : bookAndPayAction, undefined);
  const [slot, setSlot] = useState('');
  const [loc, setLoc] = useState(p.locations[0]?.id ?? 'custom');
  const fe = (k: string) => state?.fieldErrors?.[k];
  if (!p.slots.length) return <div className="mt-6"><EmptyState title="No times available on this date">Try another date. Times already booked or outside working hours are not shown.</EmptyState></div>;
  return (
    <form action={action} className="mt-6 space-y-6" noValidate>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {p.pkg && <input type="hidden" name="package_id" value={p.pkg.id} />}<input type="hidden" name="nutritionist_id" value={p.nutritionistId} /><input type="hidden" name="service_id" value={p.serviceId} /><input type="hidden" name="mode" value={p.mode} />
      <fieldset><legend className="label">4. Choose a time — {formatDate(p.slots[0]!.slot_start)} (East Africa Time)</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{p.slots.map((s) => (
          <label key={s.slot_start} className={`cursor-pointer rounded-lg border px-2 py-2 text-center text-sm font-medium transition ${slot === s.slot_start ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand/50'}`}>
            <input type="radio" name="starts_at" value={s.slot_start} className="sr-only" checked={slot === s.slot_start} onChange={() => setSlot(s.slot_start)} />{formatTime(s.slot_start)}</label>))}</div>
        {fe('starts_at') && <p role="alert" className="mt-1 text-xs font-medium text-danger">{fe('starts_at')}</p>}</fieldset>

      {p.mode === 'telephone' && <Field label="Phone number to call" htmlFor="phone" error={fe('phone')}><input id="phone" name="phone" type="tel" defaultValue={p.defaultPhone} className="input" required /></Field>}
      {p.mode === 'physical' && (
        <fieldset className="space-y-3"><legend className="label">Meeting location</legend>
          <select name="location_choice" value={loc} onChange={(e) => setLoc(e.target.value)} className="input" aria-label="Meeting location">
            {p.locations.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.address}</option>)}<option value="custom">My own address…</option></select>
          {loc === 'custom' && <><Field label="Address" htmlFor="address" error={fe('address')}><input id="address" name="address" className="input" /></Field>
            <Field label="Directions (optional)" htmlFor="directions"><input id="directions" name="directions" className="input" /></Field></>}
        </fieldset>)}
      <Field label="Anything your nutritionist should know? (optional)" htmlFor="notes"><textarea id="notes" name="notes" rows={2} className="input" /></Field>

      {p.pkg ? <Card className="bg-surface/60"><h2 className="font-semibold">5. Review</h2><dl className="mt-3 space-y-1.5 text-sm"><div className="flex justify-between"><dt className="text-ink-muted">Service</dt><dd>{p.serviceName} · {p.minutes} min</dd></div><div className="flex justify-between"><dt className="text-ink-muted">When</dt><dd>{slot ? `${formatDate(slot)}, ${formatTime(slot)}` : 'Select a time'}</dd></div><div className="flex justify-between font-semibold"><dt>Payment</dt><dd className="text-brand-deep">Covered by your package</dd></div></dl></Card> :
      <Card className="bg-surface/60">
        <h2 className="font-semibold">5. Review</h2>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-ink-muted">Service</dt><dd>{p.serviceName} · {p.minutes} min</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">When</dt><dd>{slot ? `${formatDate(slot)}, ${formatTime(slot)}` : 'Select a time'}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Consultation fee</dt><dd>{formatMoney(p.fee, p.currency)}</dd></div>
          <div className="flex justify-between font-semibold"><dt>Deposit due now ({p.depositPct}%)</dt><dd className="text-brand-deep">{formatMoney(p.deposit, p.currency)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Balance due before the consultation</dt><dd>{formatMoney(p.fee - p.deposit, p.currency)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-ink-muted">Your slot is held while you pay. The booking is confirmed only after the deposit is verified with our payment provider.</p>
      </Card>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || p.disabled}>{pending ? (p.pkg ? 'Booking…' : 'Reserving your slot…') : p.pkg ? 'Confirm booking' : `Pay ${formatMoney(p.deposit, p.currency)} deposit`}</Button>
    </form>
  );
}

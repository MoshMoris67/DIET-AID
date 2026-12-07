'use client';
import { useActionState, useState } from 'react';
import { Alert, Button, Card, Field } from '@/components/ui';
import { checkoutAction } from '@/app/cart/actions';
import { formatMoney } from '@/lib/format';

type Props = { lines: { name: string; qty: number; total: number }[]; subtotal: number; currency: string; locations: { name: string; zone: string; charge: number }[]; defaultPhone: string;
  appt: { id: string; fee: number; deposit: number } | null; disabled: boolean };
export function CheckoutForm({ lines, subtotal, currency, locations, defaultPhone, appt, disabled }: Props) {
  const [state, action, pending] = useActionState(checkoutAction, undefined);
  const hasItems = lines.length > 0; const [mode, setMode] = useState<'delivery' | 'collection'>(hasItems ? 'delivery' : 'collection'); const [loc, setLoc] = useState('');
  const fee = hasItems && mode === 'delivery' ? locations.find((l) => l.name === loc)?.charge ?? null : 0;
  const total = (appt?.deposit ?? 0) + subtotal + (fee ?? 0);
  return (
    <form action={action} className="grid gap-6 lg:grid-cols-3" noValidate>
      <div className="space-y-5 lg:col-span-2">
        {state?.error && <Alert tone="error">{state.error}</Alert>}
        {appt && <input type="hidden" name="appointment_id" value={appt.id} />}
        {hasItems && <Card><h2 className="font-semibold">Delivery or collection</h2>
          <div className="mt-3 flex gap-4 text-sm">{(['delivery', 'collection'] as const).map((m) => <label key={m} className="flex items-center gap-2"><input type="radio" name="fulfilment" value={m} checked={mode === m} onChange={() => setMode(m)} className="h-4 w-4 text-brand" />{m === 'delivery' ? 'Deliver to me' : 'I will collect (no delivery fee)'}</label>)}</div>
          {mode === 'delivery' && <div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Delivery area" htmlFor="location" error={loc && fee === null ? 'We do not deliver there' : undefined}>
              <select id="location" name="location" value={loc} onChange={(e) => setLoc(e.target.value)} className="input" required><option value="" disabled>Select your area…</option>{locations.map((l) => <option key={l.name} value={l.name}>{l.name} — {formatMoney(l.charge, currency)}</option>)}</select></Field>
            <Field label="Phone for the courier" htmlFor="phone"><input id="phone" name="phone" type="tel" defaultValue={defaultPhone} className="input" required /></Field>
            <div className="sm:col-span-2"><Field label="Street address / landmark" htmlFor="address"><textarea id="address" name="address" rows={2} className="input" required /></Field></div></div>}
          {mode === 'collection' && <input type="hidden" name="fulfilment" value="collection" />}
          {!locations.length && mode === 'delivery' && <p className="mt-3 text-sm text-warn">No delivery areas have been set up yet — please choose collection.</p>}</Card>}
        {!hasItems && <input type="hidden" name="fulfilment" value="collection" />}
      </div>
      <Card className="h-fit"><h2 className="font-semibold">Order summary</h2>
        {hasItems && <ul className="mt-3 space-y-1 text-sm">{lines.map((l) => <li key={l.name} className="flex justify-between"><span>{l.name} × {l.qty}</span><span>{formatMoney(l.total, currency)}</span></li>)}</ul>}
        <dl className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
          {appt && <><div className="flex justify-between"><dt className="text-ink-muted">Consultation fee</dt><dd>{formatMoney(appt.fee, currency)}</dd></div><div className="flex justify-between"><dt className="text-ink-muted">Consultation deposit due now</dt><dd>{formatMoney(appt.deposit, currency)}</dd></div></>}
          {hasItems && <><div className="flex justify-between"><dt className="text-ink-muted">Product subtotal</dt><dd>{formatMoney(subtotal, currency)}</dd></div><div className="flex justify-between"><dt className="text-ink-muted">Delivery fee</dt><dd>{mode === 'collection' ? 'Free (collection)' : fee === null ? 'Choose an area' : formatMoney(fee, currency)}</dd></div></>}
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total payable now</dt><dd className="text-brand-deep">{fee === null ? '—' : formatMoney(total, currency)}</dd></div>
        </dl>
        {appt && <div className="mt-3 rounded-lg bg-surface p-3 text-xs text-ink-muted"><p className="font-semibold text-ink">Outstanding consultation balance: {formatMoney(appt.fee - appt.deposit, currency)}</p><p className="mt-0.5">Due before your appointment. Not part of this payment.</p></div>}
        <Button type="submit" size="lg" className="mt-5 w-full" disabled={pending || disabled || fee === null}>{pending ? 'Preparing payment…' : 'Pay securely'}</Button>
        {disabled && <p className="mt-2 text-xs text-warn">Online payments are not configured yet.</p>}
        <p className="mt-3 text-xs text-ink-muted">Totals are recalculated by our server when you pay.</p></Card>
    </form>
  );
}

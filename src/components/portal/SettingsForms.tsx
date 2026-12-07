'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { updateServiceAction, updateSettingsAction } from '@/app/admin/ops-actions';

export const SETTING_FIELDS: [string, string, string][] = [
  ['booking.deposit_percent', 'Deposit required to confirm (%)', 'Share of the consultation fee paid up front'],
  ['booking.cancellation_window_hours', 'Free cancellation / rescheduling window (hours before)', 'Applies to customers; admins can override'],
  ['booking.hold_minutes', 'Slot hold while paying (minutes)', 'Unpaid holds are released after this'],
  ['booking.reminder_lead_minutes', 'Email reminder lead time (minutes)', 'Reminders are sent this long before the appointment'],
  ['booking.min_notice_minutes', 'Minimum booking notice (minutes)', 'Earliest bookable time from now'],
  ['booking.balance_due_hours', 'Balance becomes "due" (hours before)', 'Unpaid balances are flagged inside this window'],
];
export function SettingsForm({ values }: { values: Record<string, number> }) {
  const [s, a, pending] = useActionState(updateSettingsAction, undefined);
  return (<form action={a} className="grid max-w-3xl gap-4 sm:grid-cols-2" noValidate>
    <div className="space-y-2 sm:col-span-2">{s?.error && <Alert tone="error">{s.error}</Alert>}{s?.success && <Alert tone="success">{s.success}</Alert>}</div>
    {SETTING_FIELDS.map(([k, l, h]) => <Field key={k} label={l} htmlFor={k} hint={h} error={s?.fieldErrors?.[k]}><input id={k} name={k} type="number" defaultValue={values[k]} className="input" /></Field>)}
    <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</Button></div></form>);
}
export function ServiceForm({ svc }: { svc: { id: string; name: string; duration_minutes: number } }) {
  const [s, a, pending] = useActionState(updateServiceAction, undefined);
  return (<form action={a} className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={svc.id} />
    <Field label="Service" htmlFor={`n${svc.id}`}><input id={`n${svc.id}`} name="name" defaultValue={svc.name} className="input" /></Field>
    <Field label="Minutes" htmlFor={`d${svc.id}`}><input id={`d${svc.id}`} name="duration_minutes" type="number" defaultValue={svc.duration_minutes} className="input w-28" /></Field>
    <Button size="sm" type="submit" disabled={pending}>Save</Button>{s?.success && <span className="pb-2 text-sm text-brand">Saved</span>}{(s?.error || s?.fieldErrors) && <span className="pb-2 text-sm text-danger">{s.error ?? 'Check values'}</span>}</form>);
}

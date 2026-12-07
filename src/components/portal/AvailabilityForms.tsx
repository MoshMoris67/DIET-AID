'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { addExceptionAction, addHoursAction } from '@/app/nutritionist/availability/actions';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function HoursForm() {
  const [s, a, pending] = useActionState(addHoursAction, undefined); const fe = (k: string) => s?.fieldErrors?.[k];
  return (<form action={a} className="grid items-start gap-3 sm:grid-cols-5" noValidate>
    <div className="sm:col-span-5 space-y-2">{s?.error && <Alert tone="error">{s.error}</Alert>}{s?.success && <Alert tone="success">{s.success}</Alert>}</div>
    <Field label="Day" htmlFor="weekday"><select id="weekday" name="weekday" className="input" defaultValue="1">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
    <Field label="From" htmlFor="start_time" error={fe('start_time')}><input id="start_time" name="start_time" type="time" defaultValue="09:00" className="input" /></Field>
    <Field label="To" htmlFor="end_time" error={fe('end_time')}><input id="end_time" name="end_time" type="time" defaultValue="17:00" className="input" /></Field>
    <Field label="Slot every (min)" htmlFor="slot_minutes" error={fe('slot_minutes')}><input id="slot_minutes" name="slot_minutes" type="number" min={5} max={120} step={5} defaultValue={15} className="input" /></Field>
    <div className="sm:pt-7"><Button type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add hours'}</Button></div></form>);
}
export function ExceptionForm() {
  const [s, a, pending] = useActionState(addExceptionAction, undefined); const fe = (k: string) => s?.fieldErrors?.[k];
  return (<form action={a} className="grid items-start gap-3 sm:grid-cols-5" noValidate>
    <div className="sm:col-span-5 space-y-2">{s?.error && <Alert tone="error">{s.error}</Alert>}{s?.success && <Alert tone="success">{s.success}</Alert>}</div>
    <Field label="Type" htmlFor="kind"><select id="kind" name="kind" className="input"><option value="break">Break</option><option value="blocked">Blocked time</option><option value="leave">Leave</option></select></Field>
    <Field label="From (EAT)" htmlFor="starts" error={fe('starts')}><input id="starts" name="starts" type="datetime-local" className="input" /></Field>
    <Field label="Until (EAT)" htmlFor="ends" error={fe('ends')}><input id="ends" name="ends" type="datetime-local" className="input" /></Field>
    <Field label="Note" htmlFor="reason"><input id="reason" name="reason" className="input" /></Field>
    <div className="sm:pt-7"><Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Block time'}</Button></div></form>);
}

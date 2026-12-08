import { notFound } from 'next/navigation';
import { Button, ButtonLink, Card, EmptyState, Field, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { adminAddExceptionAction, adminAddHoursAction, adminRemoveExceptionAction, adminRemoveHoursAction } from '../../../schedule-actions';
export const metadata = { title: 'Nutritionist schedule' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params; const sp = await searchParams; await requirePermission('nutritionists.manage'); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound(); const supabase = await createClient();
  const { data: n } = await supabase.from('nutritionists').select('id,user_profiles!nutritionists_user_id_fkey(full_name)').eq('id', id).maybeSingle(); if (!n) notFound();
  const name = (n.user_profiles as unknown as { full_name: string } | null)?.full_name ?? 'Nutritionist';
  const [{ data: hrs }, { data: ex }] = await Promise.all([supabase.from('nutritionist_availability').select('id,weekday,start_time,end_time,slot_minutes').eq('nutritionist_id', id).order('weekday').order('start_time'), supabase.from('availability_exceptions').select('id,kind,starts_at,ends_at,reason').eq('nutritionist_id', id).gte('ends_at', new Date().toISOString()).order('starts_at')]);
  return (<><PageHeader title={`Schedule — ${name}`} description="Customers can only book inside these working hours. Times are East Africa Time. Two ranges on one day create a break between them." actions={<ButtonLink href="/admin/nutritionists" variant="ghost" size="sm">← Nutritionists</ButtonLink>} /><AdminBanner saved={sp.saved} error={sp.error} />
    <div className="space-y-6">
      <Card><h2 className="mb-4 font-semibold">Weekly working hours</h2>
        <form action={adminAddHoursAction} className="grid items-end gap-3 sm:grid-cols-5"><input type="hidden" name="nutritionist_id" value={id} />
          <Field label="Day" htmlFor="weekday"><select id="weekday" name="weekday" className="input" defaultValue="1">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
          <Field label="From" htmlFor="start_time"><input id="start_time" name="start_time" type="time" defaultValue="09:00" className="input" /></Field><Field label="To" htmlFor="end_time"><input id="end_time" name="end_time" type="time" defaultValue="17:00" className="input" /></Field>
          <Field label="Slot every (min)" htmlFor="slot_minutes"><input id="slot_minutes" name="slot_minutes" type="number" min={5} max={120} step={5} defaultValue={15} className="input" /></Field><Button type="submit">Add hours</Button></form>
        <div className="mt-6">{hrs?.length ? <ul className="divide-y divide-line">{hrs.map((h) => <li key={h.id} className="flex items-center justify-between py-3 text-sm"><span><strong className="inline-block w-24">{DAYS[h.weekday]}</strong>{h.start_time.slice(0, 5)} – {h.end_time.slice(0, 5)} <span className="text-ink-muted">· every {h.slot_minutes} min</span></span><form action={adminRemoveHoursAction}><input type="hidden" name="nutritionist_id" value={id} /><input type="hidden" name="id" value={h.id} /><button className="font-semibold text-danger hover:underline">Remove</button></form></li>)}</ul> : <EmptyState title="No working hours yet">Until hours are added, nobody can book this nutritionist.</EmptyState>}</div></Card>
      <Card><h2 className="mb-4 font-semibold">Breaks, blocked time and leave</h2>
        <form action={adminAddExceptionAction} className="grid items-end gap-3 sm:grid-cols-5"><input type="hidden" name="nutritionist_id" value={id} /><Field label="Type" htmlFor="kind"><select id="kind" name="kind" className="input"><option value="break">Break</option><option value="blocked">Blocked time</option><option value="leave">Leave</option></select></Field><Field label="From (EAT)" htmlFor="starts"><input id="starts" name="starts" type="datetime-local" className="input" /></Field><Field label="Until (EAT)" htmlFor="ends"><input id="ends" name="ends" type="datetime-local" className="input" /></Field><Field label="Note" htmlFor="reason"><input id="reason" name="reason" className="input" /></Field><Button type="submit">Block time</Button></form>
        <div className="mt-6">{ex?.length ? <ul className="divide-y divide-line">{ex.map((e) => <li key={e.id} className="flex items-center justify-between py-3 text-sm"><span><strong className="capitalize">{e.kind}</strong> · {formatDateTime(e.starts_at)} → {formatDateTime(e.ends_at)}{e.reason && <span className="text-ink-muted"> · {e.reason}</span>}</span><form action={adminRemoveExceptionAction}><input type="hidden" name="nutritionist_id" value={id} /><input type="hidden" name="id" value={e.id} /><button className="font-semibold text-danger hover:underline">Remove</button></form></li>)}</ul> : <p className="text-sm text-ink-muted">Nothing blocked.</p>}</div></Card>
    </div></>);
}

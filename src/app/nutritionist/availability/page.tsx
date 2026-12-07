import { Card, EmptyState, PageHeader } from '@/components/ui';
import { ExceptionForm, HoursForm } from '@/components/portal/AvailabilityForms';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { removeExceptionAction, removeHoursAction } from './actions';
export const metadata = { title: 'My availability' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export default async function Page() {
  const user = await requireRole(['nutritionist'], '/nutritionist/availability');
  const supabase = await createClient();
  const { data: me } = await supabase.from('nutritionists').select('id').eq('user_id', user.id).single();
  const [{ data: hours }, { data: ex }] = await Promise.all([
    supabase.from('nutritionist_availability').select('id,weekday,start_time,end_time,slot_minutes').eq('nutritionist_id', me!.id).order('weekday').order('start_time'),
    supabase.from('availability_exceptions').select('id,kind,starts_at,ends_at,reason').eq('nutritionist_id', me!.id).gte('ends_at', new Date().toISOString()).order('starts_at'),
  ]);
  return (<><PageHeader title="My availability" description="Customers can only book inside your working hours. Times are East Africa Time. Two hour ranges in one day create a break between them." />
    <div className="space-y-6">
      <Card><h2 className="mb-4 font-semibold">Weekly working hours</h2><HoursForm />
        <div className="mt-6">{hours?.length ? <ul className="divide-y divide-line">{hours.map((h) => <li key={h.id} className="flex items-center justify-between py-3 text-sm"><span><strong className="inline-block w-24">{DAYS[h.weekday]}</strong>{h.start_time.slice(0, 5)} – {h.end_time.slice(0, 5)} <span className="text-ink-muted">· every {h.slot_minutes} min</span></span>
          <form action={removeHoursAction}><input type="hidden" name="id" value={h.id} /><button className="font-semibold text-danger hover:underline">Remove</button></form></li>)}</ul>
          : <EmptyState title="No working hours yet">Add your hours above — until you do, nobody can book you.</EmptyState>}</div></Card>
      <Card><h2 className="mb-4 font-semibold">Breaks, blocked time and leave</h2><ExceptionForm />
        <div className="mt-6">{ex?.length ? <ul className="divide-y divide-line">{ex.map((e) => <li key={e.id} className="flex items-center justify-between py-3 text-sm"><span><strong className="capitalize">{e.kind}</strong> · {formatDateTime(e.starts_at)} → {formatDateTime(e.ends_at)}{e.reason && <span className="text-ink-muted"> · {e.reason}</span>}</span>
          <form action={removeExceptionAction}><input type="hidden" name="id" value={e.id} /><button className="font-semibold text-danger hover:underline">Remove</button></form></li>)}</ul> : <p className="text-sm text-ink-muted">Nothing blocked.</p>}</div></Card>
    </div></>);
}

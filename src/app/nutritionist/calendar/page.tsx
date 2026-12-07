import Link from 'next/link';
import { PageHeader } from '@/components/ui';
import { MonthGrid, TimeGrid, type CalAppt, type CalBlock, type CalHours } from '@/components/portal/CalendarViews';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { addDays, dayStart, labelDay, labelMonth, monthGrid, mondayOf, safeYmd, ymdOf } from '@/lib/calendar';
export const metadata = { title: 'Calendar' };

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const user = await requireRole(['nutritionist'], '/nutritionist/calendar'); const sp = await searchParams;
  const today = ymdOf(new Date()); const date = safeYmd(sp.date, today); const view = ['day', 'week', 'month'].includes(sp.view ?? '') ? (sp.view as 'day' | 'week' | 'month') : 'week';
  const days = view === 'day' ? [date] : view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i)) : monthGrid(date);
  const from = dayStart(days[0]!).toISOString(); const to = dayStart(addDays(days[days.length - 1]!, 1)).toISOString();
  const supabase = await createClient(); const { data: me } = await supabase.from('nutritionists').select('id').eq('user_id', user.id).single();
  const [{ data: ap }, { data: ex }, { data: hrs }] = await Promise.all([
    supabase.from('appointments').select('id,starts_at,ends_at,status,mode,customer_id,reference').in('status', ['confirmed', 'balance_due', 'completed', 'no_show']).gte('starts_at', from).lt('starts_at', to).order('starts_at'),
    supabase.from('availability_exceptions').select('kind,starts_at,ends_at,reason').eq('nutritionist_id', me!.id).lt('starts_at', to).gt('ends_at', from),
    supabase.from('nutritionist_availability').select('weekday,start_time,end_time').eq('nutritionist_id', me!.id).eq('active', true)]);
  const ids = [...new Set((ap ?? []).map((a) => a.customer_id))]; const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  const appts: CalAppt[] = (ap ?? []).map((a) => ({ id: a.id, starts_at: a.starts_at, ends_at: a.ends_at, status: a.status, mode: a.mode, reference: a.reference, customer: nm.get(a.customer_id) ?? 'Customer' }));
  const step = view === 'day' ? 1 : view === 'week' ? 7 : 0; const prev = view === 'month' ? addDays(`${date.slice(0, 7)}-01`, -1) : addDays(date, -step); const next = view === 'month' ? addDays(`${date.slice(0, 7)}-01`, 32) : addDays(date, step);
  const title = view === 'day' ? labelDay(date) : view === 'week' ? `${labelDay(days[0]!)} – ${labelDay(days[6]!)}` : labelMonth(date);
  const pill = (v: string) => `rounded-full border px-4 py-1.5 text-sm font-medium ${v === view ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand/50'}`;
  return (<><PageHeader title="Calendar" description="Confirmed bookings, your working hours and blocked time." />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Link href={`/nutritionist/calendar?view=${view}&date=${prev}`} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-brand-soft" aria-label="Previous">‹</Link><Link href={`/nutritionist/calendar?view=${view}&date=${today}`} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-brand-soft">Today</Link><Link href={`/nutritionist/calendar?view=${view}&date=${next}`} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-brand-soft" aria-label="Next">›</Link><h2 className="ml-2 text-lg font-semibold">{title}</h2></div>
      <div className="flex gap-2">{(['day', 'week', 'month'] as const).map((v) => <Link key={v} href={`/nutritionist/calendar?view=${v}&date=${date}`} className={pill(v)}>{v[0]!.toUpperCase() + v.slice(1)}</Link>)}</div></div>
    {view === 'month' ? <MonthGrid cells={days} month={date.slice(0, 7)} appts={appts} today={today} /> : <TimeGrid days={days} appts={appts} blocks={(ex ?? []) as CalBlock[]} hours={(hrs ?? []) as CalHours[]} today={today} />}
    {!appts.length && <p className="mt-4 text-sm text-ink-muted">No appointments in this period.</p>}</>);
}

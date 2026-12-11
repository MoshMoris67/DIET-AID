import Link from 'next/link';
import { DAY_MS, addDays, dayStart, hhmm, labelDay, weekdayOf, ymdOf } from '@/lib/calendar';

export type CalAppt = { id: string; starts_at: string; ends_at: string; status: string; mode: string; customer: string; reference: string };
export type CalBlock = { kind: string; starts_at: string; ends_at: string; reason: string | null };
export type CalHours = { weekday: number; start_time: string; end_time: string };
const H0 = 7, H1 = 21, PX = 44;                       // visible 07:00–21:00
const MODE: Record<string, string> = { online_video: 'Video', telephone: 'Phone', physical: 'In person' };
const tone: Record<string, string> = { confirmed: 'bg-brand text-white', balance_due: 'bg-gold text-ink', completed: 'bg-ink-muted/80 text-white', no_show: 'bg-danger/80 text-white' };
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const top = (m: number) => ((Math.min(Math.max(m, H0 * 60), H1 * 60) - H0 * 60) / 60) * PX;

export function DayColumn({ day, appts, blocks, hours, compact }: { day: string; appts: CalAppt[]; blocks: CalBlock[]; hours: CalHours[]; compact?: boolean }) {
  const s = dayStart(day).getTime(); const m = (iso: string) => (new Date(iso).getTime() - s) / 60000;
  return (
    <div className="relative border-l border-line" style={{ height: (H1 - H0) * PX }}>
      {hours.filter((h) => h.weekday === weekdayOf(day)).map((h, i) => <div key={i} className="absolute inset-x-0 bg-brand-soft/60" style={{ top: top(mins(h.start_time)), height: top(mins(h.end_time)) - top(mins(h.start_time)) }} title={`Working hours ${h.start_time.slice(0, 5)}–${h.end_time.slice(0, 5)}`} />)}
      {blocks.filter((b) => m(b.ends_at) > 0 && m(b.starts_at) < 1440).map((b, i) => <div key={i} className="absolute inset-x-0 bg-[repeating-linear-gradient(135deg,rgb(var(--line)),rgb(var(--line))_4px,transparent_4px,transparent_8px)] opacity-90" style={{ top: top(m(b.starts_at)), height: Math.max(top(m(b.ends_at)) - top(m(b.starts_at)), 4) }} title={`${b.kind}${b.reason ? `: ${b.reason}` : ''}`}><span className="sr-only">{b.kind}</span></div>)}
      {appts.map((a) => <Link key={a.id} href={`/nutritionist/consultations/${a.id}`} className={`absolute inset-x-0.5 overflow-hidden rounded-md px-1.5 py-0.5 text-[11px] leading-tight shadow-sm ring-1 ring-white/60 hover:brightness-110 ${tone[a.status] ?? 'bg-brand text-white'}`} style={{ top: top(m(a.starts_at)), height: Math.max(top(m(a.ends_at)) - top(m(a.starts_at)), 20) }} title={`${hhmm(a.starts_at)}–${hhmm(a.ends_at)} ${a.customer} (${MODE[a.mode]})`}>
        <strong>{hhmm(a.starts_at)}</strong> {compact ? '' : MODE[a.mode]}<br /><span className="font-medium">{a.customer}</span></Link>)}
    </div>
  );
}

export function TimeGutter() {
  return <div style={{ height: (H1 - H0) * PX }} className="relative w-12 shrink-0 text-right text-[10px] text-ink-muted">{Array.from({ length: H1 - H0 }, (_, i) => <span key={i} className="absolute right-1" style={{ top: i * PX - 6 }}>{String(H0 + i).padStart(2, '0')}:00</span>)}</div>;
}

export function TimeGrid({ days, appts, blocks, hours, today }: { days: string[]; appts: CalAppt[]; blocks: CalBlock[]; hours: CalHours[]; today: string }) {
  const by = (d: string) => appts.filter((a) => ymdOf(new Date(a.starts_at)) === d);
  return (
    <div tabIndex={0} role="region" aria-label="Calendar" className="overflow-x-auto rounded-xl2 border border-line bg-white shadow-card">
      <div className="min-w-[640px]">
        <div className="flex border-b border-line"><div className="w-12 shrink-0" />{days.map((d) => <Link key={d} href={`/nutritionist/calendar?view=day&date=${d}`} className={`flex-1 border-l border-line py-2 text-center text-xs font-semibold hover:bg-brand-soft ${d === today ? 'text-brand' : 'text-ink'}`}>{labelDay(d)}{d === today && <span className="ml-1 rounded-full bg-brand px-1.5 text-[9px] text-white">today</span>}</Link>)}</div>
        <div className="flex"><TimeGutter />{days.map((d) => <div key={d} className="flex-1"><DayColumn day={d} appts={by(d)} blocks={blocks} hours={hours} compact={days.length > 1} /></div>)}</div>
      </div>
      <p className="border-t border-line px-3 py-2 text-xs text-ink-muted"><span className="mr-3 inline-block h-2.5 w-2.5 rounded-sm bg-brand-soft ring-1 ring-brand/30" /> working hours <span className="mx-3 inline-block h-2.5 w-2.5 rounded-sm bg-line" /> blocked / break / leave · times are East Africa Time</p>
    </div>
  );
}

export function MonthGrid({ cells, month, appts, today }: { cells: string[]; month: string; appts: CalAppt[]; today: string }) {
  const by = new Map<string, CalAppt[]>(); appts.forEach((a) => { const d = ymdOf(new Date(a.starts_at)); by.set(d, [...(by.get(d) ?? []), a]); });
  return (
    <div className="overflow-hidden rounded-xl2 border border-line bg-white shadow-card">
      <div className="grid grid-cols-7 border-b border-line bg-surface text-center text-xs font-semibold text-ink-muted">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">{cells.map((d) => { const list = by.get(d) ?? []; const inMonth = d.slice(0, 7) === month;
        return <Link key={d} href={`/nutritionist/calendar?view=day&date=${d}`} className={`min-h-[84px] border-b border-l border-line p-1.5 text-xs hover:bg-brand-soft ${inMonth ? '' : 'bg-surface/70 text-ink-muted'}`}><span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold ${d === today ? 'bg-brand text-white' : ''}`}>{Number(d.slice(8))}</span>
          {list.slice(0, 2).map((a) => <p key={a.id} className="mt-0.5 truncate rounded bg-brand-soft px-1 text-[10px] text-brand-deep">{hhmm(a.starts_at)} {a.customer}</p>)}{list.length > 2 && <p className="mt-0.5 text-[10px] text-ink-muted">+{list.length - 2} more</p>}</Link>; })}</div>
    </div>
  );
}
void DAY_MS; void addDays;

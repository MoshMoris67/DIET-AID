import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
export const metadata = { title: 'Appointments' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/appointments');
  const supabase = await createClient();
  const { data } = await supabase.from('appointments').select('id,reference,status,mode,starts_at,duration_minutes,contact_phone,customer_id,customer_notes').neq('status', 'pending_payment').order('starts_at', { ascending: false }).limit(100);
  const ids = [...new Set((data ?? []).map((a) => a.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name,phone').in('id', ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id, p]));
  const { data: locs } = await supabase.from('appointment_locations').select('appointment_id,address');
  const loc = new Map((locs ?? []).map((l) => [l.appointment_id, l.address]));
  const now = Date.now(); const up = (data ?? []).filter((a) => new Date(a.starts_at).getTime() >= now).reverse(); const past = (data ?? []).filter((a) => new Date(a.starts_at).getTime() < now);
  const Row = ({ a }: { a: NonNullable<typeof data>[number] }) => (<tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.starts_at)}</td><td><p className="font-medium">{who.get(a.customer_id)?.full_name ?? 'Customer'}</p><p className="text-xs text-ink-muted">{a.reference}</p></td>
    <td>{MODE_LABEL[a.mode]} · {a.duration_minutes} min{a.mode === 'telephone' && <span className="block text-xs text-ink-muted">Call {a.contact_phone}</span>}{a.mode === 'physical' && <span className="block text-xs text-ink-muted">{loc.get(a.id)}</span>}</td><td><StatusBadge status={a.status} /></td></tr>);
  const T = ({ rows }: { rows: typeof up }) => <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>When</th><th>Customer</th><th>Type</th><th>Status</th></tr></thead><tbody>{rows.map((a) => <Row key={a.id} a={a} />)}</tbody></table></Card>;
  return (<><PageHeader title="Appointments" description="Confirmed bookings appear here once the deposit is verified." />
    <h2 className="mb-2 font-semibold">Upcoming</h2>{up.length ? <T rows={up} /> : <EmptyState title="No upcoming appointments" />}
    <h2 className="mb-2 mt-8 font-semibold">Past</h2>{past.length ? <T rows={past} /> : <p className="text-sm text-ink-muted">None yet.</p>}</>);
}

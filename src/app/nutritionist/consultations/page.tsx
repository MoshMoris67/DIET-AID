import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
export const metadata = { title: 'Consultations' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/consultations');
  const supabase = await createClient();
  const { data } = await supabase.from('appointments').select('id,reference,starts_at,status,mode,customer_id').in('status', ['confirmed', 'balance_due', 'completed', 'no_show']).order('starts_at', { ascending: false }).limit(100);
  const { data: reps } = await supabase.from('consultation_reports').select('appointment_id,status');
  const rs = new Map((reps ?? []).map((r) => [r.appointment_id, r.status]));
  const ids = [...new Set((data ?? []).map((a) => a.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  return (<><PageHeader title="Consultations" description="Open a consultation to take notes, finish it and write the report." />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>When</th><th>Customer</th><th>Type</th><th>Status</th><th>Report</th><th /></tr></thead>
      <tbody>{data.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.starts_at)}</td><td>{nm.get(a.customer_id)}</td><td>{MODE_LABEL[a.mode]}</td><td><StatusBadge status={a.status} /></td><td>{rs.get(a.id) ? <StatusBadge status={rs.get(a.id)!} /> : <span className="text-ink-muted">—</span>}</td><td><Link className="font-semibold text-brand hover:underline" href={`/nutritionist/consultations/${a.id}`}>Open</Link></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No consultations yet" />}</>);
}

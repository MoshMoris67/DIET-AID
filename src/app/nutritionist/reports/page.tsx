import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'Reports' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/reports');
  const supabase = await createClient();
  const { data } = await supabase.from('consultation_reports').select('id,appointment_id,customer_id,status,updated_at,return_reason').order('updated_at', { ascending: false });
  const ids = [...new Set((data ?? []).map((r) => r.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  return (<><PageHeader title="Reports" description="Draft → submitted → approved by an administrator → released to the customer." />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Updated</th><th>Customer</th><th>Status</th><th>Feedback</th><th /></tr></thead>
      <tbody>{data.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{formatDateTime(r.updated_at)}</td><td>{nm.get(r.customer_id)}</td><td><StatusBadge status={r.status} /></td><td className="max-w-xs text-ink-muted">{r.status === 'returned' ? r.return_reason : ''}</td><td><Link className="font-semibold text-brand hover:underline" href={`/nutritionist/consultations/${r.appointment_id}`}>{r.status === 'draft' || r.status === 'returned' ? 'Edit' : 'View'}</Link></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No reports yet">Open a consultation to start a report.</EmptyState>}</>);
}

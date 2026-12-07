import Link from 'next/link';
import { Alert, Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'Report approvals' };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; done?: string }> }) {
  await requirePermission('reports.approve'); const sp = await searchParams; const status = sp.status ?? 'submitted';
  const supabase = await createClient();
  const { data } = await supabase.from('consultation_reports').select('id,status,submitted_at,customer_id,nutritionist_id,updated_at').eq('status', status as never).order('updated_at', { ascending: false }).limit(100);
  const cids = [...new Set((data ?? []).map((r) => r.customer_id))];
  const [{ data: profs }, { data: nuts }] = await Promise.all([cids.length ? supabase.from('user_profiles').select('id,full_name').in('id', cids) : Promise.resolve({ data: [] }), supabase.from('nutritionists').select('id,user_profiles!nutritionists_user_id_fkey(full_name)')]);
  const cn = new Map((profs ?? []).map((p) => [p.id, p.full_name])); const nn = new Map((nuts ?? []).map((n) => [n.id, (n.user_profiles as unknown as { full_name: string } | null)?.full_name]));
  return (<><PageHeader title="Report approvals" description="Customers only ever see reports you approve." />
    {sp.done && <div className="mb-4"><Alert tone="success">Report {sp.done}.</Alert></div>}
    <div className="mb-4 flex gap-2 text-sm">{['submitted', 'returned', 'approved', 'draft'].map((s) => <Link key={s} href={`/admin/reports?status=${s}`} className={`rounded-full border px-4 py-1.5 font-medium ${s === status ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{s}</Link>)}</div>
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Updated</th><th>Customer</th><th>Nutritionist</th><th>Status</th><th /></tr></thead>
      <tbody>{data.map((r) => <tr key={r.id}><td>{formatDateTime(r.updated_at)}</td><td>{cn.get(r.customer_id)}</td><td>{nn.get(r.nutritionist_id)}</td><td><StatusBadge status={r.status} /></td><td><Link className="font-semibold text-brand hover:underline" href={`/admin/reports/${r.id}`}>{r.status === 'submitted' ? 'Review' : 'View'}</Link></td></tr>)}</tbody></table></Card>
      : <EmptyState title={`No ${status} reports`} />}</>);
}

import Link from 'next/link';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'Customers' };
export default async function Page() {
  await requirePermission('customers.view');
  const supabase = await createClient();
  const { data } = await supabase.from('customers').select('user_id,customer_no,created_at,user_profiles(full_name,email,phone,location,status)').order('created_at', { ascending: false }).limit(200);
  type Row = { user_id: string; customer_no: number; created_at: string; user_profiles: { full_name: string; email: string; phone: string | null; location: string | null; status: string } | null };
  const rows = (data ?? []) as unknown as Row[];
  return (<><PageHeader title="Customers" description="Contact details only. Health records require the separate sensitive-records permission and are access-logged." />
    {rows.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>No.</th><th>Name</th><th>Email</th><th>Phone</th><th>Location</th><th>Status</th><th>Joined</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.user_id}><td>{r.customer_no}</td><td className="font-medium"><Link className="text-brand hover:underline" href={`/admin/customers/${r.user_id}`}>{r.user_profiles?.full_name}</Link></td><td>{r.user_profiles?.email}</td><td>{r.user_profiles?.phone ?? '—'}</td><td>{r.user_profiles?.location ?? '—'}</td><td><Badge tone={r.user_profiles?.status === 'active' ? 'green' : 'red'}>{r.user_profiles?.status}</Badge></td><td>{formatDateTime(r.created_at)}</td></tr>)}</tbody></table></Card>
      : <EmptyState title="No customers yet">Customers appear here after they register.</EmptyState>}</>);
}

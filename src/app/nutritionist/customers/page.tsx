import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'My customers' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/customers');
  const supabase = await createClient();
  const { data: asg } = await supabase.from('customer_assignments').select('customer_id,created_at').eq('active', true);
  const ids = (asg ?? []).map((a) => a.customer_id);
  const [{ data: profs }, { data: appts }] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id,full_name,phone,location').in('id', ids) : Promise.resolve({ data: [] }), ids.length ? supabase.from('appointments').select('customer_id,starts_at,status').in('customer_id', ids).in('status', ['confirmed', 'balance_due', 'completed']) : Promise.resolve({ data: [] })]);
  const last = new Map<string, string>(); (appts ?? []).forEach((a) => { if (a.starts_at > (last.get(a.customer_id) ?? '')) last.set(a.customer_id, a.starts_at); });
  return (<><PageHeader title="My customers" description="Customers with a confirmed booking with you. Opening a record is logged." />
    {profs?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Name</th><th>Phone</th><th>Location</th><th>Latest appointment</th><th /></tr></thead>
      <tbody>{profs.map((p) => <tr key={p.id}><td className="font-medium">{p.full_name}</td><td>{p.phone ?? '—'}</td><td>{p.location ?? '—'}</td><td>{last.get(p.id) ? formatDateTime(last.get(p.id)) : '—'}</td><td><Link className="font-semibold text-brand hover:underline" href={`/nutritionist/customers/${p.id}`}>Open record</Link></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No customers yet">Customers appear here after their first deposit is verified.</EmptyState>}</>);
}

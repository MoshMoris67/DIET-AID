import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
export const metadata = { title: 'Payments' };
export default async function Page() {
  await requirePermission('payments.view');
  const supabase = await createClient();
  const { data } = await supabase.from('payments').select('id,reference,status,method,amount,currency,created_at,paid_at,customer_id,payment_allocations(kind)').order('created_at', { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((p) => p.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const cn = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  const rev = (data ?? []).filter((p) => ['successful', 'partially_refunded'].includes(p.status)).reduce((s, p) => s + Number(p.amount), 0);
  return (<><PageHeader title="Payments" description={`Verified received (successful payments only): ${formatMoney(rev)}. Pending requests are never counted as revenue.`} />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Reference</th><th>Customer</th><th>For</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>{data.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{formatDateTime(p.paid_at ?? p.created_at)}</td><td className="font-mono text-xs">{p.reference}</td><td>{cn.get(p.customer_id)}</td>
        <td>{[...new Set((p.payment_allocations as { kind: string }[]).map((a) => a.kind.replace('consultation_', '')))].join(', ')}</td><td>{p.method?.replace(/_/g, ' ') ?? '—'}</td><td>{formatMoney(p.amount, p.currency)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No payments yet" />}</>);
}

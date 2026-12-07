import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
export const metadata = { title: 'Payments & receipts' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/payments');
  const supabase = await createClient();
  const { data } = await supabase.from('payments').select('id,reference,status,method,amount,currency,created_at,paid_at,payment_allocations(kind)').eq('customer_id', user.id).order('created_at', { ascending: false });
  const label: Record<string, string> = { consultation_deposit: 'Consultation deposit', consultation_balance: 'Consultation balance', product: 'Products', delivery: 'Delivery' };
  return (<><PageHeader title="Payments & receipts" />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Reference</th><th>For</th><th>Amount</th><th>Status</th><th /></tr></thead>
      <tbody>{data.map((p) => <tr key={p.id}><td>{formatDateTime(p.paid_at ?? p.created_at)}</td><td className="font-mono text-xs">{p.reference}</td>
        <td>{[...new Set((p.payment_allocations as { kind: string }[]).map((x) => label[x.kind]))].join(', ')}</td><td>{formatMoney(p.amount, p.currency)}</td><td><StatusBadge status={p.status} /></td>
        <td>{['successful', 'partially_refunded', 'refunded'].includes(p.status) && <a className="font-semibold text-brand hover:underline" href={`/account/payments/${p.id}/receipt`}>Receipt PDF</a>}</td></tr>)}</tbody></table></Card>
      : <EmptyState title="No payments yet">Receipts appear here after a successful payment.</EmptyState>}</>);
}

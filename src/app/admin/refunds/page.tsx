import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { refundDecisionAction } from '../ops-actions';
export const metadata = { title: 'Refunds' };
export default async function Page() {
  await requirePermission('refunds.manage');
  const supabase = await createClient();
  const { data } = await supabase.from('refunds').select('id,amount,reason,status,created_at,provider_reference,payments(reference,currency,customer_id)').order('created_at', { ascending: false }).limit(200);
  type R = { id: string; amount: number; reason: string; status: string; created_at: string; provider_reference: string | null; payments: { reference: string; currency: string } | null };
  return (<><PageHeader title="Refunds" description="Cancellations inside the free window create a request automatically. Approve, then mark processed once the money has been returned through the payment provider." />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Raised</th><th>Payment</th><th>Amount</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{(data as unknown as R[]).map((r) => <tr key={r.id}><td className="whitespace-nowrap">{formatDateTime(r.created_at)}</td><td className="font-mono text-xs">{r.payments?.reference}</td><td>{formatMoney(r.amount, r.payments?.currency)}</td><td className="max-w-xs">{r.reason}</td><td><StatusBadge status={r.status} /></td>
        <td>{r.status === 'requested' && <div className="flex gap-3"><form action={refundDecisionAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value="approved" /><button className="font-semibold text-brand hover:underline">Approve</button></form><form action={refundDecisionAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value="rejected" /><button className="font-semibold text-danger hover:underline">Reject</button></form></div>}
          {r.status === 'approved' && <form action={refundDecisionAction} className="flex gap-2"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value="processed" /><input name="provider_reference" placeholder="Provider ref." className="input !w-36 !py-1" aria-label="Provider reference" /><button className="font-semibold text-brand hover:underline">Mark processed</button></form>}</td></tr>)}</tbody></table></Card>
      : <EmptyState title="No refund requests" />}</>);
}

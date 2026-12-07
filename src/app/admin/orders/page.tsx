import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { OrderStatus } from '@/components/booking/OrderStatus';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
export const metadata = { title: 'Orders' };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePermission('orders.manage'); const sp = await searchParams; const supabase = await createClient();
  let q = supabase.from('orders').select('id,order_no,status,total,currency,placed_at,fulfilment,customer_id,delivery_location').order('placed_at', { ascending: false }).limit(200); if (sp.status) q = q.eq('status', sp.status as never);
  const { data } = await q; const ids = [...new Set((data ?? []).map((o) => o.customer_id))]; const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] }; const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  return (<><PageHeader title="Orders" /><div className="mb-4 flex flex-wrap gap-2 text-sm">{['', 'pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled', 'refunded'].map((s) => <Link key={s} href={s ? `/admin/orders?status=${s}` : '/admin/orders'} className={`rounded-full border px-3 py-1 font-medium ${(sp.status ?? '') === s ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{s || 'all'}</Link>)}</div>
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Order</th><th>Customer</th><th>Type</th><th>Total</th><th>Status</th></tr></thead><tbody>{data.map((o) => <tr key={o.id}><td><Link className="font-medium text-brand hover:underline" href={`/admin/orders/${o.id}`}>{o.order_no}</Link><p className="text-xs text-ink-muted">{formatDateTime(o.placed_at)}</p></td><td>{nm.get(o.customer_id)}</td><td>{o.fulfilment === 'delivery' ? `Delivery · ${o.delivery_location}` : 'Collection'}</td><td>{formatMoney(o.total, o.currency)}</td><td><OrderStatus status={o.status} /></td></tr>)}</tbody></table></Card> : <EmptyState title="No orders" />}</>);
}

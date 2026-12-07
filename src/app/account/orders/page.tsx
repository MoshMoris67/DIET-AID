import Link from 'next/link';
import { ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { OrderStatus } from '@/components/booking/OrderStatus';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
export const metadata = { title: 'My orders' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/orders'); const supabase = await createClient();
  const { data } = await supabase.from('orders').select('id,order_no,status,total,currency,placed_at,fulfilment').eq('customer_id', user.id).order('placed_at', { ascending: false });
  return (<><PageHeader title="My orders" actions={<ButtonLink href="/shop" size="sm">Shop</ButtonLink>} />{data?.length ? <div className="space-y-3">{data.map((o) => (
    <Link key={o.id} href={`/account/orders/${o.id}`} className="block"><Card className="flex flex-wrap items-center justify-between gap-3 transition hover:shadow-lift"><div><p className="font-semibold">{o.order_no}</p><p className="text-sm text-ink-muted">{formatDateTime(o.placed_at)} · {o.fulfilment === 'delivery' ? 'Delivery' : 'Collection'}</p></div><div className="flex items-center gap-4"><span className="font-semibold">{formatMoney(o.total, o.currency)}</span><OrderStatus status={o.status} /></div></Card></Link>))}</div>
    : <EmptyState title="No orders yet" action={<ButtonLink href="/shop">Browse products</ButtonLink>} />}</>);
}

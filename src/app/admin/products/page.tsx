import Link from 'next/link';
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatMoney } from '@/lib/format';
export const metadata = { title: 'Products' };
export default async function Page() {
  await requirePermission('products.manage'); const supabase = await createClient();
  const { data } = await supabase.from('products').select('id,name,sku,price,currency,stock_on_hand,low_stock_threshold,status,product_categories(name)').order('name');
  return (<><PageHeader title="Products" actions={<ButtonLink href="/admin/products/new" size="sm">Add product</ButtonLink>} />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead><tbody>{data.map((p) => <tr key={p.id}><td><Link className="font-medium text-brand hover:underline" href={`/admin/products/${p.id}`}>{p.name}</Link><p className="text-xs text-ink-muted">{p.sku}</p></td><td>{(p.product_categories as unknown as { name: string } | null)?.name}</td><td>{formatMoney(p.price, p.currency)}</td><td>{p.stock_on_hand <= p.low_stock_threshold ? <Badge tone="amber">{p.stock_on_hand} (low)</Badge> : p.stock_on_hand}</td><td><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No products yet" action={<ButtonLink href="/admin/products/new">Add your first product</ButtonLink>}>Products you publish appear in the public shop.</EmptyState>}</>);
}

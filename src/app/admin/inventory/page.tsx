import Link from 'next/link';
import { Badge, Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { stockMovementAction } from '../commerce-actions';
export const metadata = { title: 'Inventory' };
const LABEL: Record<string, string> = { stock_received: 'Stock received', sale: 'Sale', adjustment_in: 'Adjustment +', adjustment_out: 'Adjustment −', return: 'Returned' };
export default async function Page({ searchParams }: { searchParams: Promise<{ low?: string; saved?: string; error?: string }> }) {
  await requirePermission('inventory.manage'); const sp = await searchParams; const supabase = await createClient();
  const [{ data: prods }, { data: moves }] = await Promise.all([supabase.from('products').select('id,name,sku,stock_on_hand,low_stock_threshold,status').order('name'), supabase.from('inventory_movements').select('id,product_id,movement_type,quantity,note,created_at').order('created_at', { ascending: false }).limit(60)]);
  const nm = new Map((prods ?? []).map((p) => [p.id, p.name])); const list = (prods ?? []).filter((p) => !sp.low || p.stock_on_hand <= p.low_stock_threshold);
  return (<><PageHeader title="Inventory" description="Stock changes only by recorded movements. Sales are deducted automatically after payment is verified." actions={<Link href={sp.low ? '/admin/inventory' : '/admin/inventory?low=1'} className="text-sm font-semibold text-brand hover:underline">{sp.low ? 'Show all' : 'Low stock only'}</Link>} />
    <AdminBanner saved={sp.saved} error={sp.error} />
    {list.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Product</th><th>On hand</th><th>Record movement</th></tr></thead><tbody>{list.map((p) => <tr key={p.id}><td><p className="font-medium">{p.name}</p><p className="text-xs text-ink-muted">{p.sku} · alert at {p.low_stock_threshold}</p></td><td>{p.stock_on_hand <= p.low_stock_threshold ? <Badge tone="amber">{p.stock_on_hand} low</Badge> : p.stock_on_hand}</td>
      <td><form action={stockMovementAction} className="flex flex-wrap items-center gap-2"><input type="hidden" name="product_id" value={p.id} /><select name="movement_type" className="input !w-auto !py-1.5" aria-label="Movement type"><option value="stock_received">Stock received</option><option value="adjustment_in">Adjust +</option><option value="adjustment_out">Adjust − (loss/damage)</option></select><input name="quantity" type="number" min={1} placeholder="Qty" className="input !w-20 !py-1.5" aria-label="Quantity" required /><input name="note" placeholder="Note" className="input !w-40 !py-1.5" aria-label="Note" /><Button size="sm" type="submit">Record</Button></form></td></tr>)}</tbody></table></Card>
      : <EmptyState title={sp.low ? 'No low-stock products' : 'No products yet'} />}
    <h2 className="mb-2 mt-8 font-semibold">Movement history</h2>{moves?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>When</th><th>Product</th><th>Type</th><th>Qty</th><th>Note</th></tr></thead><tbody>{moves.map((m) => <tr key={m.id}><td className="whitespace-nowrap">{formatDateTime(m.created_at)}</td><td>{nm.get(m.product_id)}</td><td>{LABEL[m.movement_type]}</td><td>{m.quantity}</td><td className="text-ink-muted">{m.note}</td></tr>)}</tbody></table></Card> : <p className="text-sm text-ink-muted">No movements yet.</p>}</>);
}

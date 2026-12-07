import Link from 'next/link';
import { Alert, Button, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatMoney } from '@/lib/format';
import { updateCartAction } from './actions';
export const metadata = { title: 'Your cart' };
type Line = { quantity: number; products: { id: string; slug: string; name: string; price: number; currency: string; stock_on_hand: number; status: string } | null };
export default async function Page({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const user = await requireRole(['customer'], '/cart'); const sp = await searchParams; const supabase = await createClient();
  const { data: cart } = await supabase.from('carts').select('id').eq('customer_id', user.id).maybeSingle();
  const { data } = cart ? await supabase.from('cart_items').select('quantity,products(id,slug,name,price,currency,stock_on_hand,status)').eq('cart_id', cart.id) : { data: [] };
  const lines = ((data ?? []) as unknown as Line[]).filter((l) => l.products);
  const ok = lines.every((l) => l.products!.status === 'active' && l.products!.stock_on_hand >= l.quantity);
  const sub = lines.reduce((s, l) => s + l.products!.price * l.quantity, 0);
  return (<div className="section"><div className="container-page max-w-4xl"><PageHeader title="Your cart" actions={<ButtonLink href="/shop" variant="ghost" size="sm">Continue shopping</ButtonLink>} />
    {sp.added && <div className="mb-4"><Alert tone="success">Added to your cart.</Alert></div>}
    {lines.length ? <div className="grid gap-6 lg:grid-cols-3"><Card className="!p-0 lg:col-span-2"><ul className="divide-y divide-line">{lines.map((l) => { const p = l.products!; return (
      <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><Link href={`/shop/${p.slug}`} className="font-semibold hover:text-brand">{p.name}</Link><p className="text-sm text-ink-muted">{formatMoney(p.price, p.currency)} each{p.stock_on_hand < l.quantity && <span className="ml-2 font-medium text-danger">Only {p.stock_on_hand} in stock</span>}</p></div>
        <form action={updateCartAction} className="flex items-center gap-2"><input type="hidden" name="product_id" value={p.id} /><input name="quantity" type="number" min={0} max={100} defaultValue={l.quantity} className="input w-20" aria-label={`Quantity for ${p.name}`} /><Button type="submit" size="sm" variant="secondary">Update</Button></form>
        <p className="w-28 text-right font-semibold">{formatMoney(p.price * l.quantity, p.currency)}</p></li>); })}</ul></Card>
      <Card><h2 className="font-semibold">Summary</h2><dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><dt className="text-ink-muted">Product subtotal</dt><dd>{formatMoney(sub)}</dd></div><div className="flex justify-between"><dt className="text-ink-muted">Delivery</dt><dd>Calculated at checkout</dd></div></dl>
        <ButtonLink href="/checkout" size="lg" className={`mt-5 w-full ${ok ? '' : 'pointer-events-none opacity-50'}`} aria-disabled={!ok}>Checkout</ButtonLink>{!ok && <p className="mt-2 text-xs text-danger">Adjust quantities to what is in stock to continue.</p>}</Card></div>
      : <EmptyState title="Your cart is empty" action={<ButtonLink href="/shop">Browse products</ButtonLink>} />}</div></div>);
}

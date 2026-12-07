import { redirect } from 'next/navigation';
import { Alert, ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import { CheckoutForm } from '@/components/booking/CheckoutForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { paymentsReady } from '@/lib/payments/start';
export const metadata = { title: 'Checkout' };
type Line = { quantity: number; products: { name: string; price: number; currency: string; stock_on_hand: number; status: string } | null };
export default async function Page({ searchParams }: { searchParams: Promise<{ appointment?: string }> }) {
  const user = await requireRole(['customer'], '/checkout'); const sp = await searchParams; const supabase = await createClient();
  const { data: cart } = await supabase.from('carts').select('id').eq('customer_id', user.id).maybeSingle();
  const { data } = cart ? await supabase.from('cart_items').select('quantity,products(name,price,currency,stock_on_hand,status)').eq('cart_id', cart.id) : { data: [] };
  const lines = ((data ?? []) as unknown as Line[]).filter((l) => l.products);
  if (lines.some((l) => l.products!.status !== 'active' || l.products!.stock_on_hand < l.quantity)) redirect('/cart');
  let appt: { id: string; fee: number; deposit: number } | null = null;
  const wanted = sp.appointment && /^[0-9a-f-]{36}$/i.test(sp.appointment) ? sp.appointment : null;
  if (wanted) { const { data: a } = await supabase.from('appointments').select('id,price_minor,deposit_minor,status,hold_expires_at').eq('id', wanted).eq('customer_id', user.id).maybeSingle();
    if (a && a.status === 'pending_payment' && a.hold_expires_at && new Date(a.hold_expires_at) > new Date()) appt = { id: a.id, fee: a.price_minor, deposit: a.deposit_minor }; }
  if (!lines.length && !appt) return (<div className="section"><div className="container-page max-w-2xl"><EmptyState title="Nothing to check out" action={<ButtonLink href="/shop">Browse products</ButtonLink>}>{wanted ? 'Your reserved consultation slot has expired. Please book again.' : 'Your cart is empty.'}</EmptyState></div></div>);
  const [{ data: locs }, { data: zones }, { data: rates }, { data: prof }] = await Promise.all([
    supabase.from('delivery_zone_locations').select('location_name,zone_id'), supabase.from('delivery_zones').select('id,name').eq('active', true),
    supabase.from('delivery_rates').select('zone_id,charge,effective_from').eq('active', true).lte('effective_from', new Date().toISOString()).order('effective_from', { ascending: false }),
    supabase.from('user_profiles').select('phone').eq('id', user.id).maybeSingle()]);
  const charge = new Map<string, number>(); (rates ?? []).forEach((r) => { if (!charge.has(r.zone_id)) charge.set(r.zone_id, Number(r.charge)); });
  const zn = new Map((zones ?? []).map((z) => [z.id, z.name]));
  const locations = (locs ?? []).filter((l) => zn.has(l.zone_id) && charge.has(l.zone_id)).map((l) => ({ name: l.location_name, zone: zn.get(l.zone_id)!, charge: charge.get(l.zone_id)! })).sort((a, b) => a.name.localeCompare(b.name));
  return (<div className="section"><div className="container-page max-w-5xl"><PageHeader title="Checkout" description="Consultation deposit, products and delivery are shown — and recorded — as separate amounts." />
    {appt && <div className="mb-4"><Alert tone="info">Your consultation slot is held for a few minutes while you pay.</Alert></div>}
    <CheckoutForm lines={lines.map((l) => ({ name: l.products!.name, qty: l.quantity, total: l.products!.price * l.quantity }))} subtotal={lines.reduce((s, l) => s + l.products!.price * l.quantity, 0)} currency="UGX" locations={locations} defaultPhone={prof?.phone ?? ''} appt={appt} disabled={!paymentsReady()} /></div></div>);
}

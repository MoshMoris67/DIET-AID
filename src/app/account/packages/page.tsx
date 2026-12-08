import Link from 'next/link';
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { payPackageAction } from '@/app/packages/actions';
export const metadata = { title: 'My packages' };
const TONE: Record<string, 'green' | 'amber' | 'gray' | 'red'> = { active: 'green', pending_payment: 'amber', completed: 'gray', expired: 'red', cancelled: 'red' };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireRole(['customer'], '/account/packages'); const sp = await searchParams; const supabase = await createClient();
  const { data: pk } = await supabase.from('customer_packages').select('id,package_id,nutritionist_id,sessions_total,sessions_used,price_minor,currency,status,expires_at,purchased_at').eq('customer_id', user.id).order('purchased_at', { ascending: false });
  const [{ data: defs }, { data: nuts }, { data: appts }] = await Promise.all([supabase.from('consultation_packages').select('id,name'), supabase.from('public_nutritionists').select('id,full_name'), supabase.from('appointments').select('id,package_id,starts_at,status').not('package_id', 'is', null).in('status', ['confirmed', 'balance_due', 'completed', 'no_show']).order('starts_at')]);
  const dn = new Map((defs ?? []).map((d) => [d.id, d.name])), nn = new Map((nuts ?? []).map((n) => [n.id, n.full_name]));
  return (<><PageHeader title="My packages" description="Bundles of consultations with one nutritionist. Sessions you book are confirmed straight away — no further payment." />
    {sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    {pk?.length ? <div className="space-y-4">{pk.map((c) => { const sess = (appts ?? []).filter((a) => a.package_id === c.id); const remaining = c.sessions_total - c.sessions_used; return (
      <Card key={c.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{dn.get(c.package_id) ?? 'Package'}</h2><p className="text-sm text-ink-muted">with {nn.get(c.nutritionist_id) ?? 'your nutritionist'} · {formatMoney(c.price_minor, c.currency)}</p></div><Badge tone={TONE[c.status] ?? 'gray'}>{c.status.replace('_', ' ')}</Badge></div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-center text-sm"><div className="rounded-lg bg-surface p-3"><dt className="text-ink-muted">Total</dt><dd className="text-xl font-bold">{c.sessions_total}</dd></div><div className="rounded-lg bg-surface p-3"><dt className="text-ink-muted">Used / booked</dt><dd className="text-xl font-bold">{c.sessions_used}</dd></div><div className="rounded-lg bg-brand-soft p-3"><dt className="text-ink-muted">Remaining</dt><dd className="text-xl font-bold text-brand-deep">{c.status === 'active' ? remaining : '—'}</dd></div></dl>
        {c.expires_at && <p className="mt-3 text-sm text-ink-muted">Expires {formatDateTime(c.expires_at)}</p>}
        {sess.length > 0 && <ul className="mt-3 divide-y divide-line text-sm">{sess.map((a, i) => <li key={a.id} className="flex justify-between py-2"><span>Session {i + 1}: <Link className="text-brand hover:underline" href={`/account/appointments/${a.id}`}>{formatDateTime(a.starts_at)}</Link></span><span className="text-ink-muted capitalize">{a.status.replace('_', ' ')}</span></li>)}</ul>}
        <div className="mt-4">{c.status === 'active' && remaining > 0 && <ButtonLink href={`/book/${c.nutritionist_id}?package=${c.id}`}>Book a session</ButtonLink>}{c.status === 'pending_payment' && <form action={payPackageAction}><input type="hidden" name="customer_package_id" value={c.id} /><Button type="submit">Pay {formatMoney(c.price_minor, c.currency)} to activate</Button></form>}</div></Card>); })}</div>
      : <EmptyState title="No packages yet" action={<ButtonLink href="/nutritionists">Choose a nutritionist</ButtonLink>}>Open a nutritionist&apos;s profile to see the packages they offer.</EmptyState>}</>);
}

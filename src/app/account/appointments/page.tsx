import Link from 'next/link';
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
export const metadata = { title: 'My appointments' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/appointments');
  const supabase = await createClient();
  const { data } = await supabase.from('appointments').select('id,reference,status,mode,starts_at,price_minor,currency,nutritionist_id').eq('customer_id', user.id).order('starts_at', { ascending: false });
  const { data: bal } = await supabase.from('appointment_balances').select('appointment_id,balance_minor');
  const owed = new Map((bal ?? []).map((b) => [b.appointment_id, b.balance_minor as number]));
  const { data: nuts } = await supabase.from('public_nutritionists').select('id,full_name');
  const nn = new Map((nuts ?? []).map((n) => [n.id, n.full_name]));
  return (<><PageHeader title="My appointments" actions={<ButtonLink href="/nutritionists" size="sm">Book new</ButtonLink>} />
    {data?.length ? <div className="space-y-3">{data.map((a) => (
      <Link key={a.id} href={`/account/appointments/${a.id}`} className="block"><Card className="flex flex-wrap items-center justify-between gap-3 transition hover:shadow-lift">
        <div><p className="font-semibold">{formatDateTime(a.starts_at)}</p><p className="text-sm text-ink-muted">{nn.get(a.nutritionist_id) ?? 'Nutritionist'} · {MODE_LABEL[a.mode]} · {a.reference}</p></div>
        <div className="flex items-center gap-3">{['confirmed', 'balance_due'].includes(a.status) && (owed.get(a.id) ?? 0) > 0 && <Badge tone="amber">Balance {formatMoney(owed.get(a.id), a.currency)}</Badge>}<StatusBadge status={a.status} /></div></Card></Link>))}</div>
      : <EmptyState title="No appointments yet" action={<ButtonLink href="/nutritionists">Find a nutritionist</ButtonLink>} />}</>);
}

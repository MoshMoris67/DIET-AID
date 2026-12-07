import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
import { adminCancelAction } from '../ops-actions';
export const metadata = { title: 'Appointments' };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePermission('appointments.manage');
  const sp = await searchParams; const supabase = await createClient();
  let q = supabase.from('appointments').select('id,reference,status,mode,starts_at,price_minor,currency,customer_id,nutritionist_id').order('starts_at', { ascending: false }).limit(200);
  if (sp.status) q = q.eq('status', sp.status as never);
  const { data } = await q;
  const { data: bal } = await supabase.from('appointment_balances').select('appointment_id,paid_minor,balance_minor');
  const b = new Map((bal ?? []).map((x) => [x.appointment_id, x]));
  const ids = [...new Set((data ?? []).flatMap((a) => [a.customer_id]))];
  const [{ data: profs }, { data: nuts }] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id,full_name').in('id', ids) : Promise.resolve({ data: [] }), supabase.from('nutritionists').select('id,user_profiles!nutritionists_user_id_fkey(full_name)')]);
  const cn = new Map((profs ?? []).map((p) => [p.id, p.full_name])); const nn = new Map((nuts ?? []).map((n) => [n.id, (n.user_profiles as unknown as { full_name: string } | null)?.full_name]));
  const statuses = ['pending_payment', 'confirmed', 'balance_due', 'completed', 'cancelled', 'rescheduled', 'no_show'];
  return (<><PageHeader title="Appointments" />
    <form className="mb-4 flex gap-2"><select name="status" defaultValue={sp.status ?? ''} className="input !w-auto" aria-label="Filter by status"><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select><button className="rounded-lg bg-brand px-4 text-sm font-semibold text-white">Filter</button></form>
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>When</th><th>Customer</th><th>Nutritionist</th><th>Type</th><th>Paid / fee</th><th>Status</th><th /></tr></thead>
      <tbody>{data.map((a) => <tr key={a.id}><td className="whitespace-nowrap"><Link className="font-medium text-brand hover:underline" href={`/admin/appointments/${a.id}`}>{formatDateTime(a.starts_at)}</Link><p className="text-xs text-ink-muted">{a.reference}</p></td><td>{cn.get(a.customer_id)}</td><td>{nn.get(a.nutritionist_id)}</td><td>{MODE_LABEL[a.mode]}</td>
        <td>{formatMoney(b.get(a.id)?.paid_minor ?? 0, a.currency)} / {formatMoney(a.price_minor, a.currency)}</td><td><StatusBadge status={a.status} /></td>
        <td>{['pending_payment', 'confirmed', 'balance_due'].includes(a.status) && <form action={adminCancelAction}><input type="hidden" name="id" value={a.id} /><button className="font-semibold text-danger hover:underline">Cancel</button></form>}</td></tr>)}</tbody></table></Card>
      : <EmptyState title="No appointments" />}</>);
}

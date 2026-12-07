import { Badge, Card, EmptyState, PageHeader, Stat } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatMoney, formatDateTime } from '@/lib/format';
export const metadata = { title: 'Nutritionist overview' };
export default async function Page() {
  const user = await requireRole(['nutritionist'], '/nutritionist');
  const supabase = await createClient();
  const [{ data: me }, { count }, { data: next }] = await Promise.all([
    supabase.from('nutritionists').select('id,years_experience,qualifications,nutritionist_categories(name,consultation_fee,currency)').eq('user_id', user.id).maybeSingle(),
    supabase.from('customer_assignments').select('customer_id', { count: 'exact', head: true }).eq('active', true),
    supabase.from('appointments').select('id,reference,starts_at,mode').in('status', ['confirmed', 'balance_due']).gte('starts_at', new Date().toISOString()).order('starts_at').limit(5),
  ]);
  const cat = me?.nutritionist_categories as unknown as { name: string; consultation_fee: number; currency: string } | null;
  return (<>
    <PageHeader title={`Welcome, ${user.fullName}`} description="Your professional workspace" />
    <div className="grid gap-4 sm:grid-cols-3">
      <Stat label="Assigned customers" value={count ?? 0} />
      <Stat label="Category" value={cat ? <Badge tone="gold" className="text-base">{cat.name}</Badge> : '—'} note="Set by an administrator" />
      <Stat label="Consultation fee" value={cat ? formatMoney(cat.consultation_fee, cat.currency) : '—'} />
    </div>
    <Card className="mt-6"><h2 className="font-semibold">Next appointments</h2><div className="mt-4">{next?.length ? <ul className="divide-y divide-line text-sm">{next.map((a) => <li key={a.id} className="flex justify-between py-2"><span>{formatDateTime(a.starts_at)}</span><span className="text-ink-muted">{a.reference}</span></li>)}</ul> : <EmptyState title="Nothing scheduled">Set your working hours under Availability so customers can book you.</EmptyState>}</div></Card>
  </>);
}

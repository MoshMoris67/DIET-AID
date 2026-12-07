import Link from 'next/link';
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'Meal plans' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/meal-plans');
  const supabase = await createClient();
  const { data } = await supabase.from('meal_plans').select('id,title,status,customer_id,start_date,end_date').order('created_at', { ascending: false });
  const ids = [...new Set((data ?? []).map((p) => p.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  return (<><PageHeader title="Meal plans" actions={<ButtonLink href="/nutritionist/meal-plans/new" size="sm">New plan</ButtonLink>} />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Plan</th><th>Customer</th><th>Dates</th><th>Status</th></tr></thead>
      <tbody>{data.map((p) => <tr key={p.id}><td><Link className="font-medium text-brand hover:underline" href={`/nutritionist/meal-plans/${p.id}`}>{p.title}</Link></td><td>{nm.get(p.customer_id)}</td><td>{p.start_date ?? '—'} → {p.end_date ?? '—'}</td><td><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No meal plans yet" action={<ButtonLink href="/nutritionist/meal-plans/new">Create a meal plan</ButtonLink>} />}</>);
}

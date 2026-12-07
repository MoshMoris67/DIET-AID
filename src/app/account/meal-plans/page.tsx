import { Badge, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { MEAL_TYPES } from '@/lib/clinical';
export const metadata = { title: 'My meal plans' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/meal-plans'); const supabase = await createClient();
  const { data: plans } = await supabase.from('meal_plans').select('*').eq('customer_id', user.id).order('created_at', { ascending: false });
  const ids = (plans ?? []).map((p) => p.id);
  const { data: items } = ids.length ? await supabase.from('meal_plan_items').select('*').in('meal_plan_id', ids).order('day_index') : { data: [] };
  const label = Object.fromEntries(MEAL_TYPES); const order = MEAL_TYPES.map(([k]) => k);
  const Plan = ({ p }: { p: NonNullable<typeof plans>[number] }) => { const mine = (items ?? []).filter((i) => i.meal_plan_id === p.id); const days = [...new Set(mine.map((i) => i.day_index))];
    return <Card key={p.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{p.title}</h2><p className="text-sm text-ink-muted">{p.start_date ?? ''} {p.end_date ? `→ ${p.end_date}` : ''}</p></div><div className="flex items-center gap-3"><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge><a href={`/account/meal-plans/${p.id}/pdf`} className="text-sm font-semibold text-brand hover:underline">Download / print PDF</a></div></div>
      {p.goals && <p className="mt-3 text-sm"><strong>Goals:</strong> {p.goals}</p>}{p.dietary_instructions && <p className="mt-2 whitespace-pre-line text-sm">{p.dietary_instructions}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{days.map((d) => <div key={d} className="rounded-lg bg-surface p-3"><h3 className="text-sm font-semibold text-brand">Day {d}</h3><ul className="mt-1 space-y-1 text-sm">{mine.filter((i) => i.day_index === d).sort((a, b) => order.indexOf(a.meal_type) - order.indexOf(b.meal_type)).map((i) => <li key={i.id}><strong>{label[i.meal_type]}:</strong> {i.food_items}{i.portion && <span className="text-ink-muted"> ({i.portion})</span>}</li>)}</ul></div>)}</div>
      {p.recommendations && <p className="mt-4 whitespace-pre-line text-sm text-ink-muted">{p.recommendations}</p>}</Card>; };
  const active = (plans ?? []).filter((p) => p.status === 'active'); const prev = (plans ?? []).filter((p) => p.status !== 'active');
  return (<><PageHeader title="My meal plans" />{plans?.length ? <div className="space-y-6">{active.length > 0 && <div className="space-y-4"><h2 className="font-semibold">Active</h2>{active.map((p) => <Plan key={p.id} p={p} />)}</div>}{prev.length > 0 && <div className="space-y-4"><h2 className="font-semibold">Previous</h2>{prev.map((p) => <Plan key={p.id} p={p} />)}</div>}</div> : <EmptyState title="No meal plans yet">Your nutritionist will publish a plan after your consultation.</EmptyState>}</>);
}

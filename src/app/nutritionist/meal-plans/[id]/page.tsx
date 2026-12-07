import { notFound } from 'next/navigation';
import { Badge, Button, Card, Field, PageHeader } from '@/components/ui';
import { Banner } from '@/components/portal/Banner';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { MEAL_TYPES } from '@/lib/clinical';
import { addMealItemAction, deleteMealItemAction, setPlanStatusAction, updateMealPlanAction } from '../../clinical-actions';
export const metadata = { title: 'Meal plan' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; day?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  await requireRole(['nutritionist'], `/nutritionist/meal-plans/${id}`);
  const supabase = await createClient();
  const { data: p } = await supabase.from('meal_plans').select('*').eq('id', id).maybeSingle(); if (!p) notFound();
  const [{ data: items }, { data: cust }] = await Promise.all([supabase.from('meal_plan_items').select('*').eq('meal_plan_id', id).order('day_index').order('sort_order'), supabase.from('user_profiles').select('full_name').eq('id', p.customer_id).maybeSingle()]);
  const days = new Map<number, typeof items>(); (items ?? []).forEach((i) => days.set(i.day_index, [...(days.get(i.day_index) ?? []), i]));
  const order = MEAL_TYPES.map(([k]) => k); const label = Object.fromEntries(MEAL_TYPES);
  const nextDay = Number(sp.day) || Math.max(1, ...(items ?? []).map((i) => i.day_index));
  return (<><PageHeader title={p.title} description={`For ${cust?.full_name ?? 'customer'}`} actions={<Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge>} /><Banner saved={sp.saved} error={sp.error} />
    <div className="grid gap-5 lg:grid-cols-3"><div className="space-y-5 lg:col-span-2">
      <Card><h2 className="font-semibold">Meals</h2>
        {days.size ? <div className="mt-3 space-y-5">{[...days.entries()].map(([d, list]) => <div key={d}><h3 className="text-sm font-semibold text-brand">Day {d}</h3><ul className="mt-1 divide-y divide-line text-sm">{list!.sort((a, b) => order.indexOf(a.meal_type) - order.indexOf(b.meal_type)).map((i) => <li key={i.id} className="flex items-start justify-between gap-3 py-2"><span><strong>{label[i.meal_type]}:</strong> {i.food_items}{i.portion && <span className="text-ink-muted"> · {i.portion}</span>}{i.notes && <span className="block text-xs text-ink-muted">{i.notes}</span>}</span>
          <form action={deleteMealItemAction}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="meal_plan_id" value={id} /><button className="text-xs font-semibold text-danger hover:underline">Remove</button></form></li>)}</ul></div>)}</div> : <p className="mt-2 text-sm text-ink-muted">No meals yet.</p>}
        <form action={addMealItemAction} className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-4"><input type="hidden" name="meal_plan_id" value={id} />
          <Field label="Day" htmlFor="day_index"><input id="day_index" name="day_index" type="number" min={1} max={366} defaultValue={nextDay} className="input" /></Field>
          <Field label="Meal" htmlFor="meal_type"><select id="meal_type" name="meal_type" className="input">{MEAL_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <div className="sm:col-span-2"><Field label="Foods" htmlFor="food_items"><input id="food_items" name="food_items" className="input" required /></Field></div>
          <Field label="Portion" htmlFor="portion"><input id="portion" name="portion" className="input" /></Field>
          <div className="sm:col-span-2"><Field label="Notes" htmlFor="notes"><input id="notes" name="notes" className="input" /></Field></div>
          <div className="sm:pt-7"><Button type="submit">Add meal</Button></div></form></Card></div>
      <div className="space-y-5">
        <Card><h2 className="font-semibold">Visibility</h2><p className="mt-1 text-sm text-ink-muted">Customers only see plans that are <strong>active</strong> or completed.</p>
          <div className="mt-3 flex flex-wrap gap-2">{([['active', 'Publish to customer', 'primary', p.status !== 'active'], ['completed', 'Mark completed', 'secondary', p.status === 'active'], ['draft', 'Unpublish', 'ghost', p.status === 'active'], ['archived', 'Archive', 'ghost', p.status !== 'archived']] as const).filter((x) => x[3]).map(([st, label, variant]) => (
            <form key={st} action={setPlanStatusAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={st} /><Button type="submit" size="sm" variant={variant}>{label}</Button></form>))}</div></Card>
        <Card><h2 className="font-semibold">Plan details</h2><form action={updateMealPlanAction} className="mt-3 space-y-3"><input type="hidden" name="id" value={id} />
          <Field label="Title" htmlFor="title"><input id="title" name="title" defaultValue={p.title} className="input" /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Start" htmlFor="start_date"><input id="start_date" name="start_date" type="date" defaultValue={p.start_date ?? ''} className="input" /></Field><Field label="End" htmlFor="end_date"><input id="end_date" name="end_date" type="date" defaultValue={p.end_date ?? ''} className="input" /></Field></div>
          <Field label="Goals" htmlFor="goals"><textarea id="goals" name="goals" rows={2} defaultValue={p.goals ?? ''} className="input" /></Field>
          <Field label="Dietary instructions" htmlFor="dietary_instructions"><textarea id="dietary_instructions" name="dietary_instructions" rows={3} defaultValue={p.dietary_instructions ?? ''} className="input" /></Field>
          <Field label="Recommendations" htmlFor="recommendations"><textarea id="recommendations" name="recommendations" rows={3} defaultValue={p.recommendations ?? ''} className="input" /></Field><Button type="submit" size="sm">Save details</Button></form></Card></div></div></>);
}

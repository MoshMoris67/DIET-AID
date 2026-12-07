import { Banner } from '@/components/portal/Banner';
import { Button, Card, Field, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { createMealPlanAction } from '../../clinical-actions';
export const metadata = { title: 'New meal plan' };
export default async function Page({ searchParams }: { searchParams: Promise<{ customer?: string; appointment?: string; error?: string }> }) {
  await requireRole(['nutritionist'], '/nutritionist/meal-plans/new'); const sp = await searchParams;
  const supabase = await createClient();
  const { data: asg } = await supabase.from('customer_assignments').select('customer_id').eq('active', true);
  const ids = (asg ?? []).map((a) => a.customer_id);
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  return (<><PageHeader title="New meal plan" description="Based on the customer's assessment. You can add meals after creating it." /><Banner error={sp.error} />
    <Card><form action={createMealPlanAction} className="max-w-2xl space-y-4"><input type="hidden" name="appointment_id" value={sp.appointment ?? ''} />
      <Field label="Customer" htmlFor="customer_id"><select id="customer_id" name="customer_id" defaultValue={sp.customer ?? ''} className="input" required><option value="" disabled>Select…</option>{profs?.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select></Field>
      <Field label="Plan title" htmlFor="title"><input id="title" name="title" className="input" placeholder="e.g. 4-week weight management plan" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Start date" htmlFor="start_date"><input id="start_date" name="start_date" type="date" className="input" /></Field><Field label="End date" htmlFor="end_date"><input id="end_date" name="end_date" type="date" className="input" /></Field></div>
      <Field label="Goals" htmlFor="goals"><textarea id="goals" name="goals" rows={2} className="input" /></Field>
      <Field label="Dietary instructions" htmlFor="dietary_instructions"><textarea id="dietary_instructions" name="dietary_instructions" rows={3} className="input" /></Field>
      <Field label="Additional recommendations" htmlFor="recommendations"><textarea id="recommendations" name="recommendations" rows={3} className="input" /></Field>
      <Button type="submit">Create plan</Button></form></Card></>);
}

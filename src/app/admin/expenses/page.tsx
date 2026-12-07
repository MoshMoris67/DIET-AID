import { Button, Card, EmptyState, Field, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatMoney, todayInTz } from '@/lib/format';
import { addExpenseAction } from '../commerce-actions';
export const metadata = { title: 'Expenses' };
export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requirePermission('expenses.manage'); const sp = await searchParams; const supabase = await createClient();
  const { data } = await supabase.from('expenses').select('id,category,description,amount,currency,incurred_on').order('incurred_on', { ascending: false }).limit(200);
  return (<><PageHeader title="Expenses" /><AdminBanner saved={sp.saved} error={sp.error} />
    <Card className="mb-6"><form action={addExpenseAction} className="grid items-end gap-3 sm:grid-cols-5"><Field label="Date" htmlFor="incurred_on"><input id="incurred_on" name="incurred_on" type="date" defaultValue={todayInTz()} max={todayInTz()} className="input" required /></Field><Field label="Category" htmlFor="category"><input id="category" name="category" className="input" placeholder="e.g. Marketing" required /></Field><Field label="Description" htmlFor="description"><input id="description" name="description" className="input" required /></Field><Field label="Amount (UGX)" htmlFor="amount"><input id="amount" name="amount" type="number" min={1} className="input" required /></Field><Button type="submit">Add expense</Button></form></Card>
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>{data.map((e) => <tr key={e.id}><td>{e.incurred_on}</td><td>{e.category}</td><td>{e.description}</td><td>{formatMoney(e.amount, e.currency)}</td></tr>)}</tbody></table></Card> : <EmptyState title="No expenses recorded" />}</>);
}

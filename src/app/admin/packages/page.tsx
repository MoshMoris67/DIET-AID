import { Badge, Button, Card, Field, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { savePackageAction } from '../package-actions';
export const metadata = { title: 'Consultation packages' };
export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requirePermission('services.manage'); const sp = await searchParams; const supabase = await createClient();
  const { data } = await supabase.from('consultation_packages').select('*').order('created_at');
  const Form = ({ p }: { p?: NonNullable<typeof data>[number] }) => (
    <form action={savePackageAction} className="grid items-end gap-3 sm:grid-cols-6">{p && <input type="hidden" name="id" value={p.id} />}
      <div className="sm:col-span-2"><Field label="Name" htmlFor={`n${p?.id ?? 'new'}`}><input id={`n${p?.id ?? 'new'}`} name="name" defaultValue={p?.name ?? ''} className="input" required /></Field></div>
      <Field label="Sessions" htmlFor={`s${p?.id ?? 'new'}`}><input id={`s${p?.id ?? 'new'}`} name="session_count" type="number" min={2} max={52} defaultValue={p?.session_count ?? 4} className="input" required /></Field>
      <Field label="Discount %" htmlFor={`d${p?.id ?? 'new'}`}><input id={`d${p?.id ?? 'new'}`} name="discount_percent" type="number" min={0} max={90} step="0.5" defaultValue={p ? Number(p.discount_percent) : 0} className="input" /></Field>
      <Field label="Expires after (days)" htmlFor={`e${p?.id ?? 'new'}`}><input id={`e${p?.id ?? 'new'}`} name="expiry_days" type="number" min={1} defaultValue={p?.expiry_days ?? ''} placeholder="never" className="input" /></Field>
      <div className="flex items-center gap-3"><label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="h-4 w-4 rounded border-line text-brand" />Active</label><Button size="sm" type="submit">{p ? 'Save' : 'Create'}</Button></div></form>);
  return (<><PageHeader title="Consultation packages" description="The price is the nutritionist's category fee × sessions, less the discount. Changes apply to NEW purchases only; packages already bought keep their price, sessions and expiry." /><AdminBanner saved={sp.saved} error={sp.error} />
    <div className="space-y-4">{data?.map((p) => <Card key={p.id}><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{p.name}</h2><Badge tone={p.active ? 'green' : 'gray'}>{p.active ? 'Active' : 'Disabled'}</Badge></div><Form p={p} /></Card>)}
      <Card><h2 className="mb-3 font-semibold">Add a package</h2><Form /></Card></div></>);
}

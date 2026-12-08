import Link from 'next/link';
import { Alert, Badge, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { changeCategoryAction, setStatusAction } from '../actions';
export const metadata = { title: 'Nutritionists' };

type Row = { id: string; user_id: string; qualifications: string; years_experience: number; category_id: string; user_profiles: { full_name: string; email: string; status: string } | null };
export default async function Page({ searchParams }: { searchParams: Promise<{ created?: string; error?: string }> }) {
  await requirePermission('nutritionists.manage');
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from('nutritionists').select('id,user_id,qualifications,years_experience,category_id,user_profiles!nutritionists_user_id_fkey(full_name,email,status)').order('created_at', { ascending: false }),
    supabase.from('nutritionist_categories').select('id,name').eq('active', true).order('sort_order'),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  return (<>
    <PageHeader title="Nutritionists" description="Only administrators can create professional accounts." actions={<ButtonLink href="/admin/nutritionists/new">Add nutritionist</ButtonLink>} />
    <div className="mb-4 space-y-3">
      {sp.created === '1' && <Alert tone="success">Nutritionist created. An email was sent so they can set their password.</Alert>}
      {sp.created === 'nomail' && <Alert tone="warning">Account created, but the invitation email could not be sent (email delivery is probably not configured). Use “Forgot password” for this address once email is set up.</Alert>}
      {sp.error && <Alert tone="error">{sp.error}</Alert>}
    </div>
    {rows.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Name</th><th>Qualifications</th><th>Category</th><th>Status</th><th>Account</th><th>Schedule</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><p className="font-medium">{r.user_profiles?.full_name}</p><p className="text-xs text-ink-muted">{r.user_profiles?.email}</p></td>
          <td className="max-w-xs"><p className="line-clamp-2">{r.qualifications}</p><p className="text-xs text-ink-muted">{r.years_experience} yrs</p></td>
          <td><form action={changeCategoryAction} className="flex items-center gap-2"><input type="hidden" name="nutritionist_id" value={r.id} />
            <select name="category_id" defaultValue={r.category_id} className="input !w-auto !py-1.5" aria-label={`Category for ${r.user_profiles?.full_name}`}>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <button className="text-sm font-semibold text-brand hover:underline">Update</button></form></td>
          <td><Badge tone={r.user_profiles?.status === 'active' ? 'green' : 'red'}>{r.user_profiles?.status}</Badge></td>
          <td><form action={setStatusAction}><input type="hidden" name="user_id" value={r.user_id} /><input type="hidden" name="status" value={r.user_profiles?.status === 'active' ? 'deactivated' : 'active'} />
            <button className="text-sm font-semibold text-brand hover:underline">{r.user_profiles?.status === 'active' ? 'Deactivate' : 'Activate'}</button></form></td>
          <td><Link href={`/admin/nutritionists/${r.id}/schedule`} className="text-sm font-semibold text-brand hover:underline">Manage hours</Link></td>
        </tr>))}</tbody></table></Card>
      : <EmptyState title="No nutritionists yet" action={<Link href="/admin/nutritionists/new" className="font-semibold text-brand hover:underline">Create the first nutritionist account</Link>}>Verify qualifications first, then create the account.</EmptyState>}
  </>);
}

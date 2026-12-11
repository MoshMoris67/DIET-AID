import { Alert, Badge, Card, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { setRolePermissionAction } from '../people-actions';
export const metadata = { title: 'Roles & permissions' };
export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireRole(['super_admin'], '/admin/roles'); const sp = await searchParams; const supabase = await createClient();
  const [{ data: perms }, { data: rp }] = await Promise.all([supabase.from('permissions').select('key,label').order('key'), supabase.from('role_permissions').select('role_key,permission_key')]);
  const has = (r: string, p: string) => (rp ?? []).some((x) => x.role_key === r && x.permission_key === p);
  return (<><PageHeader title="Roles & permissions" description="The Super Admin always has every permission. Choose what Premium and Operations Admins can do — changes apply immediately. Nutritionist categories (Premium / Classic / Ordinary) are separate and never grant permissions." />
    {sp.saved && <div className="mb-4"><Alert tone="success">Saved.</Alert></div>}{sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Permission</th><th className="text-center">Super Admin</th><th className="text-center">Premium Admin</th><th className="text-center">Operations Admin</th></tr></thead><tbody>{(perms ?? []).map((p) => <tr key={p.key}><td><p className="font-medium">{p.label}</p><p className="font-mono text-xs text-ink-muted">{p.key}</p></td><td className="text-center"><Badge tone="green">Always</Badge></td>
      {(['premium_admin', 'operations_admin'] as const).map((r) => { const on = has(r, p.key); return <td key={r} className="text-center"><form action={setRolePermissionAction}><input type="hidden" name="role" value={r} /><input type="hidden" name="permission" value={p.key} /><input type="hidden" name="grant" value={String(!on)} /><button aria-label={`${on ? 'On' : 'Off'}: ${on ? 'revoke' : 'grant'} ${p.key} for ${r}`} className={`h-7 w-12 rounded-full border text-xs font-bold transition ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-muted hover:border-brand/50'}`}>{on ? 'On' : 'Off'}</button></form></td>; })}</tr>)}</tbody></table></Card></>);
}

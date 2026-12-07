import { Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'Audit logs' };
export default async function Page() {
  await requirePermission('audit.view');
  const supabase = await createClient();
  const { data } = await supabase.from('audit_logs').select('id,actor_id,action,entity_type,entity_id,created_at').order('created_at', { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: actors } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const name = new Map((actors ?? []).map((a) => [a.id, a.full_name]));
  return (<><PageHeader title="Audit logs" description="Append-only record of important actions. Most recent 200 entries." />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th></tr></thead>
      <tbody>{data.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{formatDateTime(r.created_at)}</td><td>{r.actor_id ? name.get(r.actor_id) ?? r.actor_id.slice(0, 8) : 'System / server'}</td><td>{r.action}</td><td className="text-ink-muted">{r.entity_type} <span className="font-mono text-xs">{r.entity_id?.slice(0, 8)}</span></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No audit entries yet" />}</>);
}

import Link from 'next/link';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { ACTIVITY } from '@/lib/clinical';
export const metadata = { title: 'Assessments' };
export default async function Page() {
  await requireRole(['nutritionist'], '/nutritionist/assessments');
  const supabase = await createClient();
  const { data } = await supabase.from('nutrition_assessments').select('id,customer_id,created_at,weight_kg,height_cm,activity_level,health_goals').order('created_at', { ascending: false }).limit(100);
  const ids = [...new Set((data ?? []).map((a) => a.customer_id))];
  const { data: profs } = ids.length ? await supabase.from('user_profiles').select('id,full_name').in('id', ids) : { data: [] };
  const nm = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  return (<><PageHeader title="Assessments" description="Assessments from your assigned customers, newest first." />
    {data?.length ? <Card className="!p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Submitted</th><th>Customer</th><th>Weight / height</th><th>Activity</th><th>Goals</th></tr></thead>
      <tbody>{data.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{formatDateTime(a.created_at)}</td><td><Link className="font-medium text-brand hover:underline" href={`/nutritionist/customers/${a.customer_id}`}>{nm.get(a.customer_id)}</Link></td><td>{a.weight_kg} kg · {a.height_cm} cm</td><td>{a.activity_level ? ACTIVITY[a.activity_level] : '—'}</td><td className="max-w-sm"><p className="line-clamp-2">{a.health_goals}</p></td></tr>)}</tbody></table></Card>
      : <EmptyState title="No assessments yet" />}</>);
}

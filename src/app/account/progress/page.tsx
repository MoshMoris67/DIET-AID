import { Card, PageHeader } from '@/components/ui';
import { LineChart } from '@/components/charts/LineChart';
import { Banner } from '@/components/portal/Banner';
import { ProgressForm } from '@/components/portal/ProgressForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'My progress' };
export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await requireRole(['customer'], '/account/progress'); const sp = await searchParams; const supabase = await createClient();
  const { data } = await supabase.from('progress_records').select('id,recorded_on,weight_kg,measurements,goal,observation').eq('customer_id', user.id).order('recorded_on');
  const pts = (data ?? []).filter((p) => p.weight_kg != null).map((p) => ({ date: p.recorded_on, value: Number(p.weight_kg) }));
  return (<><PageHeader title="My progress" description="Only values that you or your nutritionist have recorded are shown." /><Banner saved={sp.saved} error={sp.error} />
    <div className="grid gap-5 lg:grid-cols-2"><Card><h2 className="font-semibold">Weight</h2><div className="mt-3"><LineChart points={pts} unit="kg" label="Weight" /></div></Card>
      <Card><h2 className="font-semibold">Add a measurement</h2><div className="mt-3"><ProgressForm customerId={user.id} returnTo="/account/progress" /></div></Card></div>
    {(data?.length ?? 0) > 0 && <Card className="mt-5 !p-0 overflow-x-auto"><table className="table-base"><thead><tr><th>Date</th><th>Weight</th><th>Measurements</th><th>Notes</th></tr></thead><tbody>{[...data!].reverse().map((p) => <tr key={p.id}><td>{p.recorded_on}</td><td>{p.weight_kg ? `${p.weight_kg} kg` : '—'}</td><td>{Object.entries((p.measurements ?? {}) as Record<string, number>).map(([k, v]) => `${k.replace('_cm', '')} ${v} cm`).join(', ') || '—'}</td><td className="text-ink-muted">{p.observation ?? p.goal ?? ''}</td></tr>)}</tbody></table></Card>}</>);
}

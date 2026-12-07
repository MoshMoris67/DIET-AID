import { Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
export const metadata = { title: 'My reports' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/reports'); const supabase = await createClient();
  const { data } = await supabase.from('consultation_reports').select('id,approved_at,appointment_id').eq('customer_id', user.id).eq('status', 'approved').order('approved_at', { ascending: false });
  return (<><PageHeader title="My reports" description="Reports appear here once your nutritionist's report has been approved." />
    {data?.length ? <div className="space-y-3">{data.map((r) => <Card key={r.id} className="flex items-center justify-between"><div><p className="font-semibold">Consultation report</p><p className="text-sm text-ink-muted">Approved {formatDateTime(r.approved_at)}</p></div><a className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-deep" href={`/account/reports/${r.id}/pdf`}>Download PDF</a></Card>)}</div> : <EmptyState title="No reports yet" />}</>);
}

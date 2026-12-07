import { notFound } from 'next/navigation';
import { Alert, Button, Card, Field, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { REPORT_FIELDS, type ReportContent } from '@/lib/clinical';
import { reviewReportAction } from '../../ops-actions';
export const metadata = { title: 'Review report' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params; const sp = await searchParams; await requirePermission('reports.approve');
  const supabase = await createClient();
  const { data: r } = await supabase.from('consultation_reports').select('*').eq('id', id).maybeSingle(); if (!r) notFound();
  const [{ data: cust }, { data: vers }, { data: appt }] = await Promise.all([supabase.from('user_profiles').select('full_name').eq('id', r.customer_id).maybeSingle(), supabase.from('report_versions').select('version,status,created_at,note').eq('report_id', id).order('version', { ascending: false }), supabase.from('appointments').select('starts_at,reference').eq('id', r.appointment_id).maybeSingle()]);
  const c = r.content as ReportContent;
  return (<><PageHeader title={`Report — ${cust?.full_name ?? 'Customer'}`} description={appt ? `${formatDateTime(appt.starts_at)} · ${appt.reference}` : undefined} actions={<StatusBadge status={r.status} />} />
    {sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    <div className="grid gap-5 lg:grid-cols-3"><Card className="lg:col-span-2"><div className="space-y-4">{REPORT_FIELDS.map(([k, l]) => <div key={k}><h2 className="text-sm font-semibold text-brand">{l}</h2><p className="mt-1 whitespace-pre-line text-sm">{c[k] || <span className="text-ink-muted">—</span>}</p></div>)}</div></Card>
      <div className="space-y-5">
        {r.status === 'submitted' && <Card><h2 className="font-semibold">Decision</h2>
          <form action={reviewReportAction} className="mt-3"><input type="hidden" name="id" value={id} /><input type="hidden" name="decision" value="approved" /><Button type="submit" className="w-full">Approve &amp; release to customer</Button></form>
          <form action={reviewReportAction} className="mt-5 space-y-3 border-t border-line pt-4"><input type="hidden" name="id" value={id} /><input type="hidden" name="decision" value="returned" />
            <Field label="Reason for returning (required)" htmlFor="reason"><textarea id="reason" name="reason" rows={3} className="input" /></Field><Button type="submit" variant="secondary" className="w-full">Return for revision</Button></form></Card>}
        <Card><h2 className="font-semibold">Version history</h2><ul className="mt-3 space-y-1.5 text-sm">{vers?.map((v) => <li key={v.version}>v{v.version} · {v.status} · {formatDateTime(v.created_at)}{v.note && <span className="block text-xs text-ink-muted">{v.note}</span>}</li>)}</ul></Card></div></div></>);
}

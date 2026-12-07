import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Alert, Button, Card, Field, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { Banner } from '@/components/portal/Banner';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { MODE_LABEL } from '@/lib/data/public';
import { ACTIVITY, REPORT_FIELDS, type ReportContent } from '@/lib/clinical';
import { finishConsultationAction, saveNotesAction, saveReportAction } from '../../clinical-actions';
export const metadata = { title: 'Consultation' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  await requireRole(['nutritionist'], `/nutritionist/consultations/${id}`);
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('*').eq('id', id).maybeSingle(); if (!a || a.status === 'pending_payment') notFound();
  await supabase.rpc('log_sensitive_access', { p_entity: 'consultation', p_entity_id: id });
  const [{ data: cust }, { data: asm }, { data: notes }, { data: report }, { data: plans }] = await Promise.all([
    supabase.from('user_profiles').select('full_name,phone').eq('id', a.customer_id).maybeSingle(),
    supabase.from('nutrition_assessments').select('*').eq('customer_id', a.customer_id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('consultation_notes').select('*').eq('appointment_id', id).maybeSingle(),
    supabase.from('consultation_reports').select('*').eq('appointment_id', id).maybeSingle(),
    supabase.from('meal_plans').select('id,title').eq('customer_id', a.customer_id).order('created_at', { ascending: false }),
  ]);
  const started = new Date(a.starts_at) <= new Date(); const open = ['confirmed', 'balance_due'].includes(a.status);
  const c = (report?.content ?? {}) as ReportContent; const editable = !report || ['draft', 'returned'].includes(report.status);
  return (<>
    <PageHeader title={cust?.full_name ?? 'Consultation'} description={`${formatDateTime(a.starts_at)} · ${MODE_LABEL[a.mode]} · ${a.reference}`} actions={<StatusBadge status={a.status} />} />
    <Banner saved={sp.saved} error={sp.error} />
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card><h2 className="font-semibold">Private notes</h2><p className="text-xs text-ink-muted">Only you (and authorised administrators) can see notes. They are never shown to the customer.</p>
          <form action={saveNotesAction} className="mt-3 space-y-3"><input type="hidden" name="appointment_id" value={id} />
            <Field label="Consultation notes" htmlFor="note_private"><textarea id="note_private" name="private_notes" rows={4} defaultValue={notes?.private_notes ?? ''} className="input" /></Field>
            <Field label="Recommendations (working draft)" htmlFor="note_recommendations"><textarea id="note_recommendations" name="recommendations" rows={3} defaultValue={notes?.recommendations ?? ''} className="input" /></Field>
            <Field label="Follow-up instructions" htmlFor="note_follow_up"><textarea id="note_follow_up" name="follow_up_instructions" rows={2} defaultValue={notes?.follow_up_instructions ?? ''} className="input" /></Field>
            <Button type="submit">Save notes</Button></form></Card>
        <Card><div className="flex items-start justify-between"><h2 className="font-semibold">Consultation report</h2>{report && <StatusBadge status={report.status} />}</div>
          {report?.status === 'returned' && <div className="mt-3"><Alert tone="warning"><strong>Returned for revision:</strong> {report.return_reason}</Alert></div>}
          {report && !editable && <p className="mt-3 text-sm text-ink-muted">{report.status === 'submitted' ? 'Awaiting administrator review.' : 'Approved and released to the customer. Approved reports cannot be changed.'}</p>}
          <form action={saveReportAction} className="mt-3 space-y-3"><input type="hidden" name="appointment_id" value={id} />
            {REPORT_FIELDS.map(([k, label]) => <Field key={k} label={label} htmlFor={`rep_${k}`}><textarea id={`rep_${k}`} name={k} rows={k === 'assessment_findings' ? 3 : 3} defaultValue={c[k] ?? ''} className="input" disabled={!editable} /></Field>)}
            <Field label="Attach a meal plan (optional)" htmlFor="rep_meal_plan_id"><select id="rep_meal_plan_id" name="meal_plan_id" defaultValue={c.meal_plan_id ?? ''} className="input" disabled={!editable}><option value="">None</option>{plans?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>
            {editable && <div className="flex flex-wrap gap-3"><Button type="submit" name="intent" value="save" variant="secondary">Save draft</Button><Button type="submit" name="intent" value="submit">Submit for approval</Button></div>}</form></Card>
      </div>
      <div className="space-y-5">
        {a.mode === 'online_video' && open && <Card><h2 className="font-semibold">Video room</h2><Link href={`/consultation/${id}`} className="mt-2 inline-block rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep">Open video consultation</Link></Card>}
        {open && <Card><h2 className="font-semibold">Close consultation</h2>{started ? <form action={finishConsultationAction} className="mt-3 flex flex-wrap gap-2"><input type="hidden" name="appointment_id" value={id} /><Button type="submit" name="outcome" value="completed">Mark completed</Button><Button type="submit" name="outcome" value="no_show" variant="secondary">No-show</Button></form> : <p className="mt-2 text-sm text-ink-muted">Available once the consultation has started.</p>}</Card>}
        <Card><h2 className="font-semibold">Latest assessment</h2>{asm ? <dl className="mt-3 space-y-1.5 text-sm">{[['Weight / height', `${asm.weight_kg} kg · ${asm.height_cm} cm`], ['Activity', asm.activity_level ? ACTIVITY[asm.activity_level] : null], ['Goals', asm.health_goals], ['Allergies', asm.allergies], ['Medical history', asm.medical_history]].filter(([, v]) => v).map(([k, v]) => <div key={k as string}><dt className="text-ink-muted">{k}</dt><dd>{v}</dd></div>)}</dl> : <p className="mt-2 text-sm text-ink-muted">None.</p>}
          <Link href={`/nutritionist/customers/${a.customer_id}`} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">Full customer record →</Link></Card>
        <Card><h2 className="font-semibold">Meal plan</h2><Link href={`/nutritionist/meal-plans/new?customer=${a.customer_id}&appointment=${id}`} className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">Create a plan from this consultation →</Link></Card>
      </div></div></>);
}

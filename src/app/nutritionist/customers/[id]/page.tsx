import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Badge, Card, EmptyState, PageHeader } from '@/components/ui';
import { StatusBadge } from '@/components/booking/StatusBadge';
import { LineChart } from '@/components/charts/LineChart';
import { Banner } from '@/components/portal/Banner';
import { ProgressForm } from '@/components/portal/ProgressForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { ACTIVITY } from '@/lib/clinical';
import { startConversationAction } from '@/app/messaging-actions';
export const metadata = { title: 'Customer record' };
const uuidRe = /^[0-9a-f-]{36}$/i;
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  await requireRole(['nutritionist'], `/nutritionist/customers/${id}`); if (!uuidRe.test(id)) notFound();
  const supabase = await createClient();
  const { data: prof } = await supabase.from('user_profiles').select('full_name,email,phone,date_of_birth,gender,location,seeking_reason').eq('id', id).maybeSingle();
  if (!prof) notFound();                                    // RLS: only assigned customers are visible
  await supabase.rpc('log_sensitive_access', { p_entity: 'customer_record', p_entity_id: id });
  const [{ data: assess }, { data: docs }, { data: prog }, { data: appts }, { data: plans }] = await Promise.all([
    supabase.from('nutrition_assessments').select('*').eq('customer_id', id).order('created_at', { ascending: false }),
    supabase.from('assessment_documents').select('id,file_name,storage_path,created_at').eq('customer_id', id).order('created_at', { ascending: false }),
    supabase.from('progress_records').select('id,recorded_on,weight_kg,height_cm,measurements,goal,observation').eq('customer_id', id).order('recorded_on'),
    supabase.from('appointments').select('id,reference,starts_at,status,mode').eq('customer_id', id).neq('status', 'pending_payment').order('starts_at', { ascending: false }),
    supabase.from('meal_plans').select('id,title,status').eq('customer_id', id).order('created_at', { ascending: false }),
  ]);
  const signed = await Promise.all((docs ?? []).map(async (d) => ({ ...d, url: (await supabase.storage.from('assessment-documents').createSignedUrl(d.storage_path, 120)).data?.signedUrl })));
  const latest = assess?.[0]; const weights = (prog ?? []).filter((p) => p.weight_kg != null).map((p) => ({ date: p.recorded_on, value: Number(p.weight_kg) }));
  return (<>
    <PageHeader title={prof.full_name} description={[prof.gender, prof.location, prof.date_of_birth && `Born ${prof.date_of_birth}`].filter(Boolean).join(' · ')} actions={<div className="flex gap-2"><form action={startConversationAction}><input type="hidden" name="other" value={id} /><input type="hidden" name="base" value="/nutritionist/messages" /><button className="rounded-lg border border-brand/40 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft">Message</button></form><Link href={`/nutritionist/meal-plans/new?customer=${id}`} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep">New meal plan</Link></div>} />
    <Banner saved={sp.saved} error={sp.error} />
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><h2 className="font-semibold">Latest assessment</h2>{latest ? <dl className="mt-3 space-y-1.5 text-sm">
        {[['Recorded', formatDateTime(latest.created_at)], ['Weight / height', `${latest.weight_kg ?? '—'} kg · ${latest.height_cm ?? '—'} cm`], ['Activity', latest.activity_level ? ACTIVITY[latest.activity_level] : '—'], ['Goals', latest.health_goals], ['Preferences', latest.dietary_preferences?.join(', ')], ['Allergies', latest.allergies], ['Habits', latest.dietary_habits], ['Medical history', latest.medical_history], ['Lifestyle', latest.lifestyle], ['Notes', latest.notes], ['Reason for seeking help', prof.seeking_reason]].filter(([, v]) => v).map(([k, v]) => <div key={k as string} className="grid grid-cols-3 gap-2"><dt className="text-ink-muted">{k}</dt><dd className="col-span-2">{v}</dd></div>)}</dl> : <p className="mt-3 text-sm text-ink-muted">No assessment submitted.</p>}
        {(assess?.length ?? 0) > 1 && <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-brand">Assessment history ({assess!.length})</summary><ul className="mt-2 space-y-1 text-sm text-ink-muted">{assess!.slice(1).map((a) => <li key={a.id}>{formatDateTime(a.created_at)} — {a.weight_kg} kg, {a.height_cm} cm</li>)}</ul></details>}
        {signed.length > 0 && <div className="mt-4"><h3 className="text-sm font-semibold">Uploaded documents</h3><ul className="mt-1 text-sm">{signed.map((d) => <li key={d.id}>{d.url ? <a className="text-brand underline" href={d.url} target="_blank" rel="noopener noreferrer">{d.file_name}</a> : d.file_name}</li>)}</ul></div>}</Card>
      <Card><h2 className="font-semibold">Progress</h2><div className="mt-3"><LineChart points={weights} unit="kg" label="Weight" /></div>
        {(prog?.length ?? 0) > 0 && <ul className="mt-3 max-h-40 divide-y divide-line overflow-auto text-sm">{[...prog!].reverse().map((p) => <li key={p.id} className="py-1.5"><strong>{p.recorded_on}</strong> {p.weight_kg && `${p.weight_kg} kg`} {Object.entries((p.measurements ?? {}) as Record<string, number>).map(([k, v]) => ` · ${k.replace('_cm', '')} ${v} cm`).join('')} {p.observation && <span className="text-ink-muted">— {p.observation}</span>}</li>)}</ul>}
        <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-brand">Record a measurement</summary><div className="mt-3"><ProgressForm customerId={id} returnTo={`/nutritionist/customers/${id}`} withObservation /></div></details></Card>
      <Card><h2 className="font-semibold">Consultations</h2>{appts?.length ? <ul className="mt-3 divide-y divide-line text-sm">{appts.map((a) => <li key={a.id} className="flex items-center justify-between py-2"><Link className="font-medium text-brand hover:underline" href={`/nutritionist/consultations/${a.id}`}>{formatDateTime(a.starts_at)}</Link><StatusBadge status={a.status} /></li>)}</ul> : <p className="mt-3 text-sm text-ink-muted">None.</p>}</Card>
      <Card><h2 className="font-semibold">Meal plans</h2>{plans?.length ? <ul className="mt-3 divide-y divide-line text-sm">{plans.map((p) => <li key={p.id} className="flex items-center justify-between py-2"><Link className="font-medium text-brand hover:underline" href={`/nutritionist/meal-plans/${p.id}`}>{p.title}</Link><Badge tone={p.status === 'active' ? 'green' : 'gray'}>{p.status}</Badge></li>)}</ul> : <EmptyState title="No meal plans" />}</Card>
    </div></>);
}

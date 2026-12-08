import { notFound, redirect } from 'next/navigation';
import { Alert, Avatar, Badge, ButtonLink, Card } from '@/components/ui';
import { BookingForm } from '@/components/booking/BookingForm';
import { createClient } from '@/lib/supabase/server';
import { getSessionUser } from '@/lib/auth/session';
import { MODE_LABEL, getNutritionist } from '@/lib/data/public';
import { formatMoney, photoUrl, todayInTz } from '@/lib/format';
import { isPesapalConfigured } from '@/lib/payments/pesapal';
export const metadata = { title: 'Book a consultation' };

export default async function BookPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ service?: string; mode?: string; date?: string; package?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/book/${id}`)}`);
  if (!user.roles.includes('customer')) redirect('/');
  const n = await getNutritionist(id); if (!n) notFound();
  const supabase = await createClient();
  const [{ data: services }, { data: locations }, { count: assessments }, { data: pct }, { data: prof }] = await Promise.all([
    supabase.from('consultation_services').select('id,name,duration_minutes,is_follow_up').eq('active', true).order('sort_order'),
    supabase.from('predefined_locations').select('id,name,address').eq('active', true),
    supabase.from('nutrition_assessments').select('id', { count: 'exact', head: true }).eq('customer_id', user.id),
    supabase.from('business_settings').select('value').eq('key', 'booking.deposit_percent').maybeSingle(),
    supabase.from('user_profiles').select('phone').eq('id', user.id).maybeSingle(),
  ]);
  if (!assessments) redirect(`/account/assessment?next=${encodeURIComponent(`/book/${id}`)}`);
  const service = services?.find((s) => s.id === sp.service) ?? null;
  const mode = n.consultation_modes.includes(sp.mode ?? '') ? (sp.mode as string) : null;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date >= todayInTz() ? sp.date : null;
  let slots: { slot_start: string; slot_end: string }[] = [];
  if (service && mode && date) {
    const { data } = await supabase.rpc('get_available_slots', { p_nutritionist: id, p_service: service.id, p_date: date });
    slots = data ?? [];
  }
  let pkg: { id: string; remaining: number; total: number; expires_at: string | null } | null = null;
  if (sp.package && /^[0-9a-f-]{36}$/i.test(sp.package)) {
    const { data: cp } = await supabase.from('customer_packages').select('id,nutritionist_id,sessions_total,sessions_used,status,expires_at').eq('id', sp.package).eq('customer_id', user.id).maybeSingle();
    if (cp && cp.nutritionist_id === id && cp.status === 'active' && cp.sessions_total - cp.sessions_used > 0) pkg = { id: cp.id, remaining: cp.sessions_total - cp.sessions_used, total: cp.sessions_total, expires_at: cp.expires_at };
  }
  const depositPct = Number(pct?.value ?? 50);
  const deposit = Math.round((n.consultation_fee * depositPct) / 100);
  return (
    <div className="section"><div className="container-page max-w-3xl">
      <ButtonLink href={`/nutritionists/${id}`} variant="ghost" size="sm">← Back to profile</ButtonLink>
      <h1 className="mt-3 text-3xl font-bold">Book a consultation</h1>
      <Card className="mt-5 flex items-center gap-4"><Avatar name={n.full_name} src={photoUrl(n.photo_path)} size={56} />
        <div className="min-w-0 flex-1"><p className="font-semibold">{n.full_name}</p><Badge tone={n.category_key === 'premium' ? 'gold' : 'green'}>{n.category_name}</Badge></div>
        <div className="text-right"><p className="text-xs text-ink-muted">Fee</p><p className="font-bold text-brand-deep">{formatMoney(n.consultation_fee, n.currency)}</p></div></Card>
      {pkg && <div className="mt-4"><Alert tone="success">Booking from your package: <strong>{pkg.remaining} of {pkg.total}</strong> sessions remaining. This session is confirmed straight away — no payment needed.</Alert></div>}
      {!pkg && sp.package && <div className="mt-4"><Alert tone="warning">That package can&apos;t be used here (it may be unpaid, expired, used up, or for another nutritionist). You can still book and pay normally.</Alert></div>}
      {!isPesapalConfigured() && !pkg && <div className="mt-4"><Alert tone="warning">Online payments are not configured yet. You can look at availability, but booking is disabled until the payment provider is connected.</Alert></div>}

      <form method="get" className="mt-6 grid gap-4 rounded-xl2 border border-line bg-white p-5 sm:grid-cols-3">
        <div><label className="label" htmlFor="service">1. Service</label><select id="service" name="service" defaultValue={service?.id ?? ''} className="input" required><option value="" disabled>Choose…</option>{services?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.duration_minutes} min)</option>)}</select></div>
        <div><label className="label" htmlFor="mode">2. Consultation type</label><select id="mode" name="mode" defaultValue={mode ?? ''} className="input" required><option value="" disabled>Choose…</option>{n.consultation_modes.map((m) => <option key={m} value={m}>{MODE_LABEL[m] ?? m}</option>)}</select></div>
        <div><label className="label" htmlFor="date">3. Date</label><input id="date" name="date" type="date" min={todayInTz()} defaultValue={date ?? ''} className="input" required /></div>
        {pkg && <input type="hidden" name="package" value={pkg.id} />}
        <div className="sm:col-span-3"><button className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep">Show available times</button></div>
      </form>

      {service && mode && date && (
        <BookingForm nutritionistId={id} serviceId={service.id} mode={mode} serviceName={service.name} minutes={service.duration_minutes} date={date}
          slots={slots} locations={locations ?? []} defaultPhone={prof?.phone ?? ''} fee={n.consultation_fee} deposit={deposit} depositPct={depositPct} currency={n.currency} disabled={!pkg && !isPesapalConfigured()} pkg={pkg ? { id: pkg.id, remaining: pkg.remaining } : null} />
      )}
    </div></div>
  );
}

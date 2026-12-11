import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Avatar, Badge, ButtonLink, Card } from '@/components/ui';
import { MODE_LABEL, getNutritionist } from '@/lib/data/public';
import { formatMoney, photoUrl } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { buyPackageAction } from '@/app/packages/actions';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const n = await getNutritionist((await params).id);
  return { title: n ? n.full_name : 'Nutritionist' };
}
export default async function NutritionistProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const n = await getNutritionist((await params).id); const sp = await searchParams;
  if (!n) notFound();
  const { data: pkgs } = await (await createClient()).from('consultation_packages').select('id,name,session_count,discount_percent,expiry_days').eq('active', true).order('session_count');
  return (
    <div className="section"><div className="container-page grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <ButtonLink href="/nutritionists" variant="ghost" size="sm">← All nutritionists</ButtonLink>
        <div className="mt-4 flex items-center gap-5"><Avatar name={n.full_name} src={photoUrl(n.photo_path)} size={96} />
          <div><h1 className="text-3xl font-bold">{n.full_name}</h1><Badge tone={n.category_key === 'premium' ? 'gold' : n.category_key === 'classic' ? 'green' : 'gray'} className="mt-2">{n.category_name} nutritionist</Badge></div></div>
        <section className="mt-8"><h2 className="text-lg font-semibold">About</h2><p className="mt-2 whitespace-pre-line text-ink-muted">{n.bio ?? 'This nutritionist has not added a biography yet.'}</p></section>
        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card><h3 className="text-sm text-ink-muted">Qualifications</h3><p className="mt-1 font-medium">{n.qualifications}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Experience</h3><p className="mt-1 font-medium">{n.years_experience} {n.years_experience === 1 ? 'year' : 'years'}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Specialisation</h3><p className="mt-1 font-medium">{n.specializations.join(', ') || '—'}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Consultation types</h3><div className="mt-1 flex flex-wrap gap-1.5">{n.consultation_modes.map((m) => <Badge key={m} tone="green">{MODE_LABEL[m] ?? m}</Badge>)}</div></Card>
        </section>
      </div>
      <aside><Card className="sticky top-24">
        <p className="text-sm text-ink-muted">Consultation fee</p><p className="text-3xl font-bold text-brand-deep">{formatMoney(n.consultation_fee, n.currency)}</p>
        <p className="mt-1 text-xs text-ink-muted">A deposit confirms your booking; the balance is paid before the consultation.</p>
        <ButtonLink href={`/book/${n.id}`} size="lg" className="mt-5 w-full">Book consultation</ButtonLink>
        <p className="mt-3 text-xs text-ink-muted">You will be asked to sign in and complete a short assessment before choosing a time.</p>
        {sp.error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2 text-xs font-medium text-danger">{sp.error}</p>}
        {pkgs?.map((k) => { const total = Math.round(n.consultation_fee * k.session_count * (1 - Number(k.discount_percent) / 100)); return (
          <form key={k.id} action={buyPackageAction} className="mt-5 border-t border-line pt-4"><input type="hidden" name="package_id" value={k.id} /><input type="hidden" name="nutritionist_id" value={n.id} />
            <p className="text-sm font-semibold">{k.name}</p><p className="text-xs text-ink-muted">{k.session_count} sessions with {n.full_name}{k.expiry_days ? `, valid ${k.expiry_days} days` : ''}</p>
            <p className="mt-1 text-xl font-bold text-brand-deep">{formatMoney(total, n.currency)}{Number(k.discount_percent) > 0 && <span className="ml-2 text-xs font-semibold text-gold-ink">save {Number(k.discount_percent)}%</span>}</p>
            <button className="mt-2 w-full rounded-lg border border-brand/40 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft">Buy package</button></form>); })}
      </Card></aside>
    </div></div>
  );
}

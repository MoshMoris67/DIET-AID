import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge, ButtonLink, Card } from '@/components/ui';
import { NutritionistPortrait } from '@/components/site/Cards';
import { Reveal } from '@/components/motion/Reveal';
import { MODE_LABEL, getNutritionist } from '@/lib/data/public';
import { formatMoney } from '@/lib/format';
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
        <div className="mt-6 grid items-center gap-6 sm:grid-cols-[14rem_1fr]">
          <div className="group animate-scale-in"><NutritionistPortrait n={n} className="aspect-[4/5] rounded-[4rem_1rem_4rem_1rem] shadow-lift" sizes="224px" priority /></div>
          <div className="animate-fade-up"><Badge tone={n.category_key === 'premium' ? 'gold' : n.category_key === 'classic' ? 'green' : 'gray'}>{n.category_name} nutritionist</Badge>
            <h1 className="display mt-3 text-4xl sm:text-5xl">{n.full_name}</h1>
            {n.specializations.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{n.specializations.map((sp) => <li key={sp} className="rounded-full bg-cream px-3 py-1 text-sm font-medium text-brand-deep ring-1 ring-line">{sp}</li>)}</ul>}</div></div>
        <Reveal as="section" className="mt-10"><h2 className="display text-2xl">About</h2><p className="mt-2 whitespace-pre-line text-ink-muted">{n.bio ?? 'This nutritionist has not added a biography yet.'}</p></Reveal>
        <Reveal as="section" delay={100} className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card><h3 className="text-sm text-ink-muted">Qualifications</h3><p className="mt-1 font-medium">{n.qualifications}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Experience</h3><p className="mt-1 font-medium">{n.years_experience} {n.years_experience === 1 ? 'year' : 'years'}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Specialisation</h3><p className="mt-1 font-medium">{n.specializations.join(', ') || '—'}</p></Card>
          <Card><h3 className="text-sm text-ink-muted">Consultation types</h3><div className="mt-1 flex flex-wrap gap-1.5">{n.consultation_modes.map((m) => <Badge key={m} tone="green">{MODE_LABEL[m] ?? m}</Badge>)}</div></Card>
        </Reveal>
      </div>
      <aside><Card className="sticky top-24">
        <p className="text-sm text-ink-muted">Consultation fee</p><p className="display text-4xl text-brand-deep">{formatMoney(n.consultation_fee, n.currency)}</p>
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

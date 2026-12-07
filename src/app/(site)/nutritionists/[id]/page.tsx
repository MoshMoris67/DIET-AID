import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Avatar, Badge, ButtonLink, Card } from '@/components/ui';
import { MODE_LABEL, getNutritionist } from '@/lib/data/public';
import { formatMoney, photoUrl } from '@/lib/format';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const n = await getNutritionist((await params).id);
  return { title: n ? n.full_name : 'Nutritionist' };
}
export default async function NutritionistProfile({ params }: { params: Promise<{ id: string }> }) {
  const n = await getNutritionist((await params).id);
  if (!n) notFound();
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
        <ButtonLink href={`/login?next=/nutritionists/${n.id}`} size="lg" className="mt-5 w-full">Sign in to book</ButtonLink>
        <p className="mt-3 text-xs text-ink-muted">Live availability and the booking flow are delivered in the next development stage (booking engine and payments).</p>
      </Card></aside>
    </div></div>
  );
}

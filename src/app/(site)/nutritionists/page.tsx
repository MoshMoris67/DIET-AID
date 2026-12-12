import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import { EmptyState, NotConfigured } from '@/components/ui';
import { NutritionistCard } from '@/components/site/Cards';
import { PageHero } from '@/components/site/PageHero';
import { Reveal } from '@/components/motion/Reveal';
import { fruitBowl } from '@/assets/photos';
import { getCategories, getNutritionists } from '@/lib/data/public';
import { isSupabaseConfigured } from '@/lib/env';
import { formatMoney } from '@/lib/format';

export const metadata: Metadata = { title: 'Our Nutritionists' };
export default async function Nutritionists({ searchParams }: { searchParams: Promise<{ category?: string; specialization?: string }> }) {
  const { category, specialization } = await searchParams;
  const [cats, all] = await Promise.all([getCategories(), getNutritionists()]);
  const specs = [...new Set(all.flatMap((n) => n.specializations))].sort();
  const list = all.filter((n) => (!category || n.category_key === category) && (!specialization || n.specializations.includes(specialization)));
  const chip = (active: boolean) => clsx('rounded-full border px-4 py-2 text-sm font-medium transition-all duration-300 hover:-translate-y-0.5', active ? 'border-brand bg-brand text-white shadow-sm' : 'border-line bg-white hover:border-brand/50');
  const href = (c?: string, s?: string) => { const p = new URLSearchParams(); if (c) p.set('category', c); if (s) p.set('specialization', s); const q = p.toString(); return `/nutritionists${q ? `?${q}` : ''}`; };
  return (
    <>
      <PageHero eyebrow="Step 1 of booking" title="Choose your nutritionist" image={fruitBowl} alt="A bowl of fresh fruit">
        Compare qualifications, experience, specialisation and fees, then open a profile to see availability and book.
      </PageHero>
      <section className="section !pt-10"><div className="container-page">
        {!isSupabaseConfigured && <div className="mb-6"><NotConfigured /></div>}
        <div className="space-y-3" aria-label="Filters">
          <div className="flex flex-wrap gap-2"><Link href={href(undefined, specialization)} className={chip(!category)}>All categories</Link>
            {cats.map((c) => <Link key={c.id} href={href(c.key, specialization)} className={chip(category === c.key)}>{c.name} · {formatMoney(c.consultation_fee, c.currency)}</Link>)}</div>
          {specs.length > 0 && <div className="flex flex-wrap gap-2"><Link href={href(category)} className={chip(!specialization)}>Any specialisation</Link>
            {specs.map((s) => <Link key={s} href={href(category, s)} className={chip(specialization === s)}>{s}</Link>)}</div>}
        </div>
        <div className="mt-10">
          {list.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((n, i) => <Reveal key={n.id} delay={(i % 3) * 80}><NutritionistCard n={n} /></Reveal>)}</div>
            : <EmptyState title={all.length ? 'No nutritionists match these filters' : 'Our nutritionist profiles are being added'}>{all.length ? 'Try a different category or specialisation.' : 'Profiles appear here once an administrator has verified and activated each nutritionist.'}</EmptyState>}
        </div>
      </div></section>
    </>
  );
}

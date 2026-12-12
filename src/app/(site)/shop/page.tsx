import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import { Search } from 'lucide-react';
import { EmptyState, NotConfigured } from '@/components/ui';
import { ProductCard } from '@/components/site/Cards';
import { PageHero } from '@/components/site/PageHero';
import { Reveal } from '@/components/motion/Reveal';
import { flatlayGreen } from '@/assets/photos';
import { getProductCategories, getProducts } from '@/lib/data/public';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Shop' };
export default async function Shop({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const [cats, products] = await Promise.all([getProductCategories(), getProducts({ category, q })]);
  const chip = (a: boolean) => clsx('rounded-full border px-4 py-2 text-sm font-medium transition-all duration-300 hover:-translate-y-0.5', a ? 'border-brand bg-brand text-white shadow-sm' : 'border-line bg-white hover:border-brand/50');
  return (
    <>
      <PageHero eyebrow="Shop" title="Nutritional products" image={flatlayGreen} alt="Fresh greens and healthy ingredients">
        Selected wellness products to support a balanced diet.
      </PageHero>
      <section className="section !pt-10"><div className="container-page">
        {!isSupabaseConfigured && <div className="mb-6"><NotConfigured /></div>}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2"><Link href="/shop" className={chip(!category)}>All</Link>{cats.map((c) => <Link key={c.slug} href={`/shop?category=${c.slug}`} className={chip(category === c.slug)}>{c.name}</Link>)}</div>
          <form className="relative w-full max-w-xs" role="search">{category && <input type="hidden" name="category" value={category} />}
            <Search size={16} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input name="q" defaultValue={q} className="input !rounded-full !pl-10" placeholder="Search products" aria-label="Search products" /></form>
        </div>
        <div className="mt-10">{products.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{products.map((p, i) => <Reveal key={p.id} delay={(i % 4) * 70}><ProductCard p={p} /></Reveal>)}</div>
          : <EmptyState title="No products to show">Products appear here once an administrator publishes them.</EmptyState>}</div>
      </div></section>
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import { EmptyState, NotConfigured } from '@/components/ui';
import { ProductCard } from '@/components/site/Cards';
import { getProductCategories, getProducts } from '@/lib/data/public';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Shop' };
export default async function Shop({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q } = await searchParams;
  const [cats, products] = await Promise.all([getProductCategories(), getProducts({ category, q })]);
  const chip = (a: boolean) => clsx('rounded-full border px-4 py-1.5 text-sm font-medium', a ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand/50');
  return (
    <div className="section"><div className="container-page">
      <p className="eyebrow">Shop</p><h1 className="mt-2 text-4xl font-bold">Nutritional products</h1>
      {!isSupabaseConfigured && <div className="mt-6"><NotConfigured /></div>}
      <form className="mt-6 flex max-w-md gap-2" role="search">{category && <input type="hidden" name="category" value={category} />}
        <input name="q" defaultValue={q} className="input" placeholder="Search products" aria-label="Search products" /><button className="rounded-lg bg-brand px-4 text-sm font-semibold text-white">Search</button></form>
      <div className="mt-4 flex flex-wrap gap-2"><Link href="/shop" className={chip(!category)}>All</Link>{cats.map((c) => <Link key={c.slug} href={`/shop?category=${c.slug}`} className={chip(category === c.slug)}>{c.name}</Link>)}</div>
      <div className="mt-8">{products.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        : <EmptyState title="No products to show">Products appear here once an administrator publishes them. Cart and checkout arrive in the e-commerce stage.</EmptyState>}</div>
    </div></div>
  );
}

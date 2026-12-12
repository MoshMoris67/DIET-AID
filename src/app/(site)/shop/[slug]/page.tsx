import Image from 'next/image';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Alert, Badge, Button, ButtonLink, Card } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { formatMoney } from '@/lib/format';
import { addToCartAction } from '@/app/cart/actions';

async function load(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('products').select('id,slug,name,short_description,description,price,currency,ingredients,nutritional_info,stock_on_hand,product_categories(name),product_images(storage_path,alt,sort_order)').eq('slug', slug).eq('status', 'active').maybeSingle();
  return data as unknown as { id: string; slug: string; name: string; short_description: string | null; description: string | null; price: number; currency: string; ingredients: string | null; nutritional_info: string | null; stock_on_hand: number; product_categories: { name: string } | null; product_images: { storage_path: string; alt: string | null; sort_order: number }[] } | null;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const p = await load((await params).slug); return { title: p?.name ?? 'Product' }; }
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ cart?: string }> }) {
  const { slug } = await params; const sp = await searchParams; const p = await load(slug); if (!p) notFound();
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const imgs = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order);
  return (<div className="section"><div className="container-page grid gap-10 lg:grid-cols-2">
    <div className="space-y-3"><div className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-[3rem_1rem_3rem_1rem] bg-sand shadow-card">{imgs[0] && base ? <Image src={`${base}/storage/v1/object/public/product-images/${imgs[0].storage_path}`} alt={imgs[0].alt ?? p.name} fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]" /> : <span className="text-sm text-ink-muted">No image yet</span>}</div>
      {imgs.length > 1 && <div className="flex gap-2">{imgs.slice(1, 5).map((i) => <div key={i.storage_path} className="relative h-20 w-20 overflow-hidden rounded-xl"><Image src={`${base}/storage/v1/object/public/product-images/${i.storage_path}`} alt={i.alt ?? p.name} fill sizes="80px" className="object-cover" /></div>)}</div>}</div>
    <div><ButtonLink href="/shop" variant="ghost" size="sm">← Shop</ButtonLink><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-brand">{p.product_categories?.name}</p><h1 className="display mt-1 text-4xl sm:text-5xl">{p.name}</h1>
      <p className="display mt-3 text-4xl text-brand-deep">{formatMoney(p.price, p.currency)}</p><div className="mt-2"><Badge tone={p.stock_on_hand > 0 ? 'green' : 'red'}>{p.stock_on_hand > 0 ? (p.stock_on_hand <= 5 ? `Only ${p.stock_on_hand} left` : 'In stock') : 'Out of stock'}</Badge></div>
      {sp.cart === 'customers_only' && <div className="mt-4"><Alert tone="warning">Only customer accounts can shop.</Alert></div>}{sp.cart === 'unavailable' && <div className="mt-4"><Alert tone="error">This product is no longer available.</Alert></div>}
      <p className="mt-4 whitespace-pre-line text-ink-muted">{p.description ?? p.short_description}</p>
      <form action={addToCartAction} className="mt-6 flex items-end gap-3"><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="return_to" value={`/shop/${p.slug}`} />
        <div><label className="label" htmlFor="quantity">Quantity</label><input id="quantity" name="quantity" type="number" min={1} max={Math.max(p.stock_on_hand, 1)} defaultValue={1} className="input w-24" /></div><Button type="submit" size="lg" disabled={p.stock_on_hand < 1}>Add to cart</Button></form>
      {p.ingredients && <Card className="mt-6"><h2 className="font-semibold">Ingredients</h2><p className="mt-1 text-sm text-ink-muted">{p.ingredients}</p></Card>}{p.nutritional_info && <Card className="mt-4"><h2 className="font-semibold">Nutritional information</h2><p className="mt-1 whitespace-pre-line text-sm text-ink-muted">{p.nutritional_info}</p></Card>}
      <p className="mt-6 text-xs text-ink-muted">Nutritional products support a balanced diet and are not a substitute for medical advice or treatment.</p></div></div></div>);
}

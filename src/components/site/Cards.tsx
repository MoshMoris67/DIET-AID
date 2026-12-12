import Link from 'next/link';
import Image from 'next/image';
import clsx from 'clsx';
import { ArrowUpRight, Phone, ShoppingBag, Video, MapPin } from 'lucide-react';
import { formatMoney, photoUrl } from '@/lib/format';
import { MODE_LABEL, type PublicNutritionist, type Product } from '@/lib/data/public';
import { addToCartAction } from '@/app/cart/actions';
import { LogoMark } from './Logo';

const TIER: Record<string, string> = { premium: 'bg-gold text-ink', classic: 'bg-brand text-white', ordinary: 'bg-white text-brand-deep' };
const MODE_ICON: Record<string, typeof Video> = { online_video: Video, telephone: Phone, physical: MapPin };

export function NutritionistPortrait({ n, className, sizes = '(min-width: 1024px) 33vw, 100vw', priority = false }: { n: PublicNutritionist; className?: string; sizes?: string; priority?: boolean }) {
  const src = photoUrl(n.photo_path);
  const initials = n.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  return (
    <div className={clsx('relative overflow-hidden bg-gradient-to-br from-brand-soft via-sand to-cream', className)}>
      {src ? <Image src={src} alt={`Portrait of ${n.full_name}`} fill sizes={sizes} priority={priority} className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]" />
        : <div className="absolute inset-0 flex items-center justify-center"><LogoMark className="absolute -right-6 -top-6 h-40 w-40 opacity-[0.08]" /><span className="display text-7xl text-brand/70" aria-hidden>{initials}</span></div>}
    </div>
  );
}

export function NutritionistCard({ n }: { n: PublicNutritionist }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift hover:ring-brand/30">
      <div className="relative">
        <NutritionistPortrait n={n} className="aspect-[4/4.4]" />
        <span className={clsx('absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-sm', TIER[n.category_key] ?? TIER.ordinary)}>{n.category_name}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="display text-2xl leading-tight"><Link href={`/nutritionists/${n.id}`} className="after:absolute after:inset-0">{n.full_name}</Link></h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">{n.qualifications}</p>
        {n.specializations.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{n.specializations.slice(0, 3).map((s) => <li key={s} className="rounded-full bg-cream px-2.5 py-1 text-xs font-medium text-brand-deep ring-1 ring-line">{s}</li>)}</ul>}
        <p className="mt-3 text-xs text-ink-muted">{n.years_experience} {n.years_experience === 1 ? 'year' : 'years'} experience</p>
        <ul className="mt-2 flex gap-2 text-brand" aria-label="Consultation types">{n.consultation_modes.map((m) => { const I = MODE_ICON[m] ?? Video; return <li key={m} title={MODE_LABEL[m] ?? m} className="flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium"><I size={13} aria-hidden />{MODE_LABEL[m] ?? m}</li>; })}</ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div><p className="text-xs text-ink-muted">Consultation</p><p className="display text-2xl text-brand-deep">{formatMoney(n.consultation_fee, n.currency)}</p></div>
          <span className="relative z-10 inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-all duration-300 group-hover:bg-brand-deep group-hover:pr-3.5">Book<ArrowUpRight size={16} aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
        </div>
      </div>
    </article>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const img = p.product_images?.[0]; const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const src = img && base ? `${base}/storage/v1/object/public/product-images/${img.storage_path}` : null; const inStock = p.stock_on_hand > 0;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift">
      <div className="relative aspect-square overflow-hidden bg-sand">
        {src ? <Image src={src} alt={img?.alt ?? p.name} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.07]" />
          : <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-brand-soft to-sand"><LogoMark className="h-16 w-16 opacity-30" /></div>}
        {p.product_categories?.name && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-deep backdrop-blur">{p.product_categories.name}</span>}
        {!inStock && <span className="absolute inset-0 flex items-center justify-center bg-ink/40 text-sm font-bold uppercase tracking-widest text-white">Sold out</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="display text-xl leading-snug"><Link href={`/shop/${p.slug}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
        {p.short_description && <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">{p.short_description}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="display text-2xl text-brand-deep">{formatMoney(p.price, p.currency)}</p>
          <form action={addToCartAction} className="relative z-10"><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="quantity" value="1" /><input type="hidden" name="return_to" value="/shop" />
            <button disabled={!inStock} aria-label={`Add ${p.name} to cart`} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white shadow-sm transition-all duration-300 hover:scale-110 hover:bg-brand-deep active:scale-95 disabled:bg-ink-muted/40"><ShoppingBag size={18} aria-hidden /></button></form>
        </div>
      </div>
    </article>
  );
}
export { Link };

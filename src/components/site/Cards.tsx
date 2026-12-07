import Link from 'next/link';
import { Avatar, Badge, ButtonLink } from '@/components/ui';
import { formatMoney, photoUrl } from '@/lib/format';
import { MODE_LABEL, type PublicNutritionist, type Product } from '@/lib/data/public';

const CAT_TONE: Record<string, 'gold' | 'green' | 'gray'> = { premium: 'gold', classic: 'green', ordinary: 'gray' };

export function NutritionistCard({ n }: { n: PublicNutritionist }) {
  return (
    <article className="flex h-full flex-col rounded-xl2 border border-line bg-card p-5 shadow-card transition hover:shadow-lift">
      <div className="flex items-start gap-4">
        <Avatar name={n.full_name} src={photoUrl(n.photo_path)} size={64} />
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold">{n.full_name}</h3>
          <Badge tone={CAT_TONE[n.category_key] ?? 'gray'} className="mt-1">{n.category_name}</Badge>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-muted line-clamp-2">{n.qualifications}</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex gap-2"><dt className="text-ink-muted">Experience</dt><dd className="font-medium">{n.years_experience} {n.years_experience === 1 ? 'year' : 'years'}</dd></div>
        {n.specializations.length > 0 && <div className="flex gap-2"><dt className="text-ink-muted">Focus</dt><dd className="font-medium">{n.specializations.slice(0, 3).join(', ')}</dd></div>}
        <div className="flex flex-wrap gap-1.5 pt-1">{n.consultation_modes.map((m) => <Badge key={m}>{MODE_LABEL[m] ?? m}</Badge>)}</div>
      </dl>
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div><p className="text-xs text-ink-muted">Consultation fee</p><p className="text-lg font-bold text-brand-deep">{formatMoney(n.consultation_fee, n.currency)}</p></div>
        <ButtonLink href={`/nutritionists/${n.id}`} variant="secondary" size="sm">View profile</ButtonLink>
      </div>
    </article>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const img = p.product_images?.[0];
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const src = img && base ? `${base}/storage/v1/object/public/product-images/${img.storage_path}` : null;
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl2 border border-line bg-card shadow-card transition hover:shadow-lift">
      <div className="flex aspect-[4/3] items-center justify-center bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt={img?.alt ?? p.name} className="h-full w-full object-cover" /> : <span className="text-xs text-ink-muted">No image yet</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-brand">{p.product_categories?.name}</p>
        <h3 className="mt-1 font-semibold"><Link href={`/shop/${p.slug}`} className="after:absolute after:inset-0 hover:text-brand">{p.name}</Link></h3>
        {p.short_description && <p className="mt-1 text-sm text-ink-muted line-clamp-2">{p.short_description}</p>}
        <div className="mt-auto flex items-center justify-between pt-4">
          <span className="font-bold text-brand-deep">{formatMoney(p.price, p.currency)}</span>
          <Badge tone={p.stock_on_hand > 0 ? 'green' : 'red'}>{p.stock_on_hand > 0 ? 'In stock' : 'Out of stock'}</Badge>
        </div>
      </div>
    </article>
  );
}
export { Link };

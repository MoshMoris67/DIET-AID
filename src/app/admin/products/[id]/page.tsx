import { notFound } from 'next/navigation';
import { Button, Card, Field, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { ProductForm } from '@/components/portal/ProductForm';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { deleteProductImageAction, uploadProductImageAction } from '../../commerce-actions';
export const metadata = { title: 'Edit product' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params; const sp = await searchParams; await requirePermission('products.manage'); const supabase = await createClient();
  const [{ data: p }, { data: cats }, { data: imgs }] = await Promise.all([supabase.from('products').select('*').eq('id', id).maybeSingle(), supabase.from('product_categories').select('id,name').order('sort_order'), supabase.from('product_images').select('id,storage_path,alt').eq('product_id', id).order('sort_order')]);
  if (!p) notFound(); const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return (<><PageHeader title={p.name} description={`Stock on hand: ${p.stock_on_hand} — change it under Inventory`} /><AdminBanner saved={sp.saved} error={sp.error} />
    <div className="space-y-6"><Card><ProductForm p={p} categories={cats ?? []} /></Card>
      <Card><h2 className="font-semibold">Images</h2><div className="mt-3 flex flex-wrap gap-3">{imgs?.map((i) => <form key={i.id} action={deleteProductImageAction} className="relative">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`${base}/storage/v1/object/public/product-images/${i.storage_path}`} alt={i.alt ?? p.name} className="h-24 w-24 rounded-lg object-cover" /><input type="hidden" name="id" value={i.id} /><input type="hidden" name="product_id" value={id} /><button className="absolute right-1 top-1 rounded bg-white/90 px-1.5 text-xs font-bold text-danger" aria-label="Remove image">✕</button></form>)}{!imgs?.length && <p className="text-sm text-ink-muted">No images yet.</p>}</div>
        <form action={uploadProductImageAction} className="mt-4 flex flex-wrap items-end gap-3"><input type="hidden" name="product_id" value={id} /><Field label="Add image" htmlFor="image" hint="JPG, PNG or WebP, up to 3 MB"><input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" className="input" required /></Field><Field label="Alt text" htmlFor="alt"><input id="alt" name="alt" className="input" /></Field><Button type="submit">Upload</Button></form></Card></div></>);
}

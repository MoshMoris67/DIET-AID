import { Card, PageHeader } from '@/components/ui';
import { AdminBanner } from '@/components/portal/AdminBanner';
import { ProductForm } from '@/components/portal/ProductForm';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
export const metadata = { title: 'Add product' };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePermission('products.manage'); const sp = await searchParams; const supabase = await createClient();
  const { data: cats } = await supabase.from('product_categories').select('id,name').eq('active', true).order('sort_order');
  return (<><PageHeader title="Add product" description="Add stock afterwards under Inventory. Images can be uploaded once the product is created." /><AdminBanner error={sp.error} /><Card><ProductForm categories={cats ?? []} /></Card></>);
}

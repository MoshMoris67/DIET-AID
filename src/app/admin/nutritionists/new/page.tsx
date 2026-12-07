import { Card, PageHeader } from '@/components/ui';
import { NewNutritionistForm } from '@/components/portal/AdminForms';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
export const metadata = { title: 'Add nutritionist' };
export default async function Page() {
  await requirePermission('nutritionists.manage');
  const supabase = await createClient();
  const { data: cats } = await supabase.from('nutritionist_categories').select('id,name,consultation_fee').eq('active', true).order('sort_order');
  return (<><PageHeader title="Add nutritionist" description="Creates a verified professional account and emails them a link to set a password." /><Card><NewNutritionistForm categories={cats ?? []} /></Card></>);
}

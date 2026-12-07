import { Card, PageHeader } from '@/components/ui';
import { CategoryForm } from '@/components/portal/AdminForms';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
export const metadata = { title: 'Categories & pricing' };
export default async function Page() {
  await requirePermission('categories.manage');
  const supabase = await createClient();
  const [{ data: cats }, { data: nutri }] = await Promise.all([
    supabase.from('nutritionist_categories').select('id,key,name,description,consultation_fee,currency,target_count,sort_order').order('sort_order'),
    supabase.from('nutritionists').select('category_id'),
  ]);
  const counts = new Map<string, number>(); (nutri ?? []).forEach((n) => counts.set(n.category_id, (counts.get(n.category_id) ?? 0) + 1));
  return (<><PageHeader title="Categories & pricing" description="Fees are configuration, not code. Changing a fee never alters existing bookings." />
    <div className="grid gap-5 lg:grid-cols-3">{(cats ?? []).map((c) => <Card key={c.id}><p className="mb-3 text-sm text-ink-muted">{counts.get(c.id) ?? 0} nutritionist(s){c.target_count != null && ` · target ${c.target_count}`}</p><CategoryForm c={c} /></Card>)}</div></>);
}

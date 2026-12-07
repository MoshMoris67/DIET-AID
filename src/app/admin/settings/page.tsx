import { Card, PageHeader } from '@/components/ui';
import { SettingsForm, ServiceForm } from '@/components/portal/SettingsForms';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
export const metadata = { title: 'Settings' };
export default async function Page() {
  await requirePermission('settings.manage');
  const supabase = await createClient();
  const [{ data: rows }, { data: svcs }] = await Promise.all([supabase.from('business_settings').select('key,value').like('key', 'booking.%'), supabase.from('consultation_services').select('id,name,duration_minutes').order('sort_order')]);
  const values = Object.fromEntries((rows ?? []).map((r) => [r.key, Number(r.value)]));
  return (<><PageHeader title="Settings" description="Business rules live here, not in code." />
    <div className="space-y-6"><Card><h2 className="mb-4 font-semibold">Booking & payment rules</h2><SettingsForm values={values} /></Card>
      <Card><h2 className="mb-4 font-semibold">Consultation durations</h2><div className="space-y-3">{(svcs ?? []).map((s) => <ServiceForm key={s.id} svc={s} />)}</div></Card></div></>);
}

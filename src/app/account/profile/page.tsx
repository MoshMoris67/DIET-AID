import { PageHeader } from '@/components/ui';
import { ProfileForm } from '@/components/portal/ProfileForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'My profile' };
export default async function Page() {
  const user = await requireRole(['customer'], '/account/profile');
  const supabase = await createClient();
  const { data } = await supabase.from('user_profiles').select('full_name,phone,date_of_birth,gender,location,email').eq('id', user.id).single();
  return (<><PageHeader title="My profile" />{data && <ProfileForm profile={data} />}</>);
}

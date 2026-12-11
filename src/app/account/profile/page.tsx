import { PageHeader } from '@/components/ui';
import { ProfileForm } from '@/components/portal/ProfileForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { Alert, Button, Card } from '@/components/ui';
import { requestDeletionAction } from './privacy-actions';
export const metadata = { title: 'My profile' };
export default async function Page({ searchParams }: { searchParams: Promise<{ deletion?: string }> }) {
  const sp = await searchParams;
  const user = await requireRole(['customer'], '/account/profile');
  const supabase = await createClient();
  const { data } = await supabase.from('user_profiles').select('full_name,phone,date_of_birth,gender,location,email').eq('id', user.id).single();
  return (<><PageHeader title="My profile" />{data && <ProfileForm profile={data} />}
    <Card className="mt-8 max-w-xl"><h2 className="font-semibold">Your data</h2><p className="mt-1 text-sm text-ink-muted">You can download everything we hold about you, or ask us to delete your personal data. For legal and accounting reasons we keep payment and audit records, but they are no longer linked to your identity.</p>
      {sp.deletion === 'requested' && <div className="mt-3"><Alert tone="success">Your request was sent. An administrator will contact you to confirm before anything is deleted.</Alert></div>}{sp.deletion === 'error' && <div className="mt-3"><Alert tone="error">Could not send the request. Please try again.</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-3"><a href="/account/data-export" className="inline-flex items-center rounded-lg border border-brand/40 px-4 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft">Download my data (JSON)</a>
        <form action={requestDeletionAction}><Button type="submit" variant="ghost">Request account deletion</Button></form></div></Card></>);
}

import { Card, PageHeader } from '@/components/ui';
import { ProfileForm } from '@/components/portal/ProfileForm';
import { NutritionistSelfForm } from '@/components/portal/NutritionistSelfForm';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'My profile' };
export default async function Page() {
  const user = await requireRole(['nutritionist'], '/nutritionist/profile');
  const supabase = await createClient();
  const [{ data: p }, { data: n }] = await Promise.all([
    supabase.from('user_profiles').select('full_name,phone,date_of_birth,gender,location,email').eq('id', user.id).single(),
    supabase.from('nutritionists').select('bio,consultation_modes,qualifications,years_experience,specializations').eq('user_id', user.id).single(),
  ]);
  return (<><PageHeader title="My profile" description="Qualifications, category and fee are managed by administrators." />
    <div className="space-y-6">
      {n && <Card><h2 className="mb-4 font-semibold">Professional profile</h2><dl className="mb-6 grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-ink-muted">Qualifications</dt><dd className="font-medium">{n.qualifications}</dd></div><div><dt className="text-ink-muted">Experience</dt><dd className="font-medium">{n.years_experience} yrs</dd></div><div><dt className="text-ink-muted">Specialisation</dt><dd className="font-medium">{n.specializations.join(', ') || '—'}</dd></div></dl><NutritionistSelfForm bio={n.bio ?? ''} modes={n.consultation_modes} /></Card>}
      {p && <Card><h2 className="mb-4 font-semibold">Contact details</h2><ProfileForm profile={p} /></Card>}
    </div></>);
}

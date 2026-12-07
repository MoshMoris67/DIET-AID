import { notFound } from 'next/navigation';
import { Alert, ButtonLink, Card, PageHeader } from '@/components/ui';
import { VideoRoom } from '@/components/booking/VideoRoom';
import { createClient } from '@/lib/supabase/server';
import { requireRole, ADMIN_ROLES, homePathFor } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { isDailyConfigured } from '@/lib/video/daily';
export const metadata = { title: 'Video consultation' };
const WHY: Record<string, string> = { too_early: 'The room opens shortly before the appointment starts.', closed: 'This consultation window has closed.', balance_unpaid: 'The remaining consultation balance must be paid before you can join.', not_video: 'This is not a video consultation.', not_active: 'This appointment is not active.', not_authorised: 'You are not allowed to join this consultation.' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await requireRole(['customer', 'nutritionist', ...ADMIN_ROLES], `/consultation/${id}`);
  const supabase = await createClient(); const { data } = await supabase.rpc('video_room_access', { p_appointment: id }); const a = data?.[0];
  const back = user.roles.includes('customer') ? `/account/appointments/${id}` : homePathFor(user.roles);
  if (!a || a.reason === 'not_authorised') notFound();
  return (<div className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><PageHeader title="Video consultation" description={a.starts_at ? `${formatDateTime(a.starts_at)} · East Africa Time` : undefined} actions={<ButtonLink href={back} variant="ghost" size="sm">← Back</ButtonLink>} />
    {a.allowed ? (!isDailyConfigured() ? <Alert tone="warning"><strong>Video calling is not configured yet.</strong> The administrator needs to connect the video provider. Your appointment is unaffected.</Alert> : <VideoRoom appointmentId={id} />)
      : <Card><h2 className="font-semibold">You can&apos;t join right now</h2><p className="mt-2 text-sm text-ink-muted">{WHY[a.reason] ?? 'Not available.'}</p>{a.reason === 'too_early' && a.opens_at && <p className="mt-2 text-sm">The room opens at <strong>{formatDateTime(a.opens_at)}</strong>.</p>}{a.reason === 'balance_unpaid' && <ButtonLink href={`/account/appointments/${id}`} className="mt-4">Pay balance</ButtonLink>}</Card>}</div>);
}

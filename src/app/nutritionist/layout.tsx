import { PortalShell } from '@/components/portal/PortalShell';
import { unreadNotificationCount } from '@/lib/messaging';
import { requireRole } from '@/lib/auth/session';
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['nutritionist'], '/nutritionist');
  return <PortalShell title="Nutritionist" user={{ id: user.id, name: user.fullName, email: user.email, unread: await unreadNotificationCount() }} nav={[{ href: '/nutritionist', label: 'Overview' }, { href: '/nutritionist/calendar', label: 'Calendar' }, { href: '/nutritionist/appointments', label: 'Appointments' }, { href: '/nutritionist/availability', label: 'Availability' }, { href: '/nutritionist/customers', label: 'My customers' }, { href: '/nutritionist/messages', label: 'Messages' }, { href: '/nutritionist/assessments', label: 'Assessments' }, { href: '/nutritionist/consultations', label: 'Consultations' }, { href: '/nutritionist/meal-plans', label: 'Meal plans' }, { href: '/nutritionist/reports', label: 'Reports' }, { href: '/nutritionist/profile', label: 'My profile' }]}>{children}</PortalShell>;
}

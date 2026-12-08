import { PortalShell } from '@/components/portal/PortalShell';
import { unreadNotificationCount } from '@/lib/messaging';
import { requireRole } from '@/lib/auth/session';
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['customer'], '/account');
  return <PortalShell title="Customer" user={{ id: user.id, name: user.fullName, email: user.email, unread: await unreadNotificationCount() }} nav={[{ href: '/account', label: 'Overview' }, { href: '/account/messages', label: 'Messages' }, { href: '/account/appointments', label: 'Appointments' }, { href: '/account/reports', label: 'Reports' }, { href: '/account/meal-plans', label: 'Meal plans' }, { href: '/account/progress', label: 'Progress' }, { href: '/account/packages', label: 'Packages' }, { href: '/account/orders', label: 'Orders' }, { href: '/account/payments', label: 'Payments & receipts' }, { href: '/account/assessment', label: 'Assessment' }, { href: '/account/profile', label: 'My profile' }, { href: '/nutritionists', label: 'Find a nutritionist' }, { href: '/shop', label: 'Shop' }]}>{children}</PortalShell>;
}

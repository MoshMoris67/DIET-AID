import { PortalShell } from '@/components/portal/PortalShell';
import { requireRole } from '@/lib/auth/session';
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(['customer'], '/account');
  return <PortalShell title="Customer" user={{ name: user.fullName, email: user.email }} nav={[{ href: '/account', label: 'Overview' }, { href: '/account/appointments', label: 'Appointments' }, { href: '/account/reports', label: 'Reports' }, { href: '/account/meal-plans', label: 'Meal plans' }, { href: '/account/progress', label: 'Progress' }, { href: '/account/orders', label: 'Orders' }, { href: '/account/payments', label: 'Payments & receipts' }, { href: '/account/assessment', label: 'Assessment' }, { href: '/account/profile', label: 'My profile' }, { href: '/nutritionists', label: 'Find a nutritionist' }, { href: '/shop', label: 'Shop' }]}>{children}</PortalShell>;
}

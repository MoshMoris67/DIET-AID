import { PortalShell } from '@/components/portal/PortalShell';
import { unreadNotificationCount } from '@/lib/messaging';
import { ADMIN_ROLES, hasPermission, requireRole } from '@/lib/auth/session';

const ITEMS = [
  { href: '/admin', label: 'Dashboard', perm: null }, { href: '/admin/customers', label: 'Customers', perm: 'customers.view' },
  { href: '/admin/nutritionists', label: 'Nutritionists', perm: 'nutritionists.manage' }, { href: '/admin/categories', label: 'Categories & pricing', perm: 'categories.manage' },
  { href: '/admin/appointments', label: 'Appointments', perm: 'appointments.manage' }, { href: '/admin/reports', label: 'Report approvals', perm: 'reports.approve' }, { href: '/admin/products', label: 'Products', perm: 'products.manage' }, { href: '/admin/inventory', label: 'Inventory', perm: 'inventory.manage' }, { href: '/admin/orders', label: 'Orders', perm: 'orders.manage' }, { href: '/admin/deliveries', label: 'Deliveries', perm: 'deliveries.manage' },
  { href: '/admin/payments', label: 'Payments', perm: 'payments.view' }, { href: '/admin/expenses', label: 'Expenses', perm: 'expenses.manage' }, { href: '/admin/finance', label: 'Financial reports', perm: 'finance.view' }, { href: '/admin/refunds', label: 'Refunds', perm: 'refunds.manage' },
  { href: '/admin/settings', label: 'Settings', perm: 'settings.manage' }, { href: '/admin/announcements', label: 'Announcements', perm: 'notifications.send' }, { href: '/notifications', label: 'Notifications', perm: null },
  { href: '/admin/users', label: 'User management', perm: 'users.manage' }, { href: '/admin/roles', label: 'Roles & permissions', perm: 'role:super_admin' }, { href: '/admin/locations', label: 'Meeting locations', perm: 'services.manage' }, { href: '/admin/packages', label: 'Packages', perm: 'services.manage' }, { href: '/admin/content', label: 'Site content', perm: 'settings.manage' }, { href: '/admin/audit', label: 'Audit logs', perm: 'audit.view' },
];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(ADMIN_ROLES, '/admin');
  const allowed = await Promise.all(ITEMS.map((i) => (i.perm ? (i.perm.startsWith('role:') ? user.roles.includes(i.perm.slice(5) as never) : hasPermission(i.perm)) : true)));
  const nav = ITEMS.filter((_, i) => allowed[i]).map(({ href, label }) => ({ href, label }));
  return <PortalShell title="Administration" user={{ id: user.id, name: user.fullName, email: user.email, unread: await unreadNotificationCount() }} nav={nav}>{children}</PortalShell>;
}

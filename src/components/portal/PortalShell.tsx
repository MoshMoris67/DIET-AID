'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { BarChart3, Bell, Boxes, Calendar, CalendarDays, Circle, ClipboardList, Clock, CreditCard, FileCheck2, FileText, Gift, Home, LayoutDashboard, LogOut, Megaphone, Menu, MapPin, MessageSquare, Package, PanelLeftClose, PanelLeftOpen, Receipt, Salad, ScrollText, Search, Settings, ShieldCheck, ShoppingBag, Stethoscope, Store, Tags, TrendingUp, Truck, Undo2, User, UserCog, UserRound, Users, X, type LucideIcon } from 'lucide-react';
import { LogoMark } from '@/components/site/Logo';
import { Avatar } from '@/components/ui';
import { logoutAction } from '@/app/(auth)/actions';
import { NotificationBell } from './NotificationBell';

export type NavItem = { href: string; label: string };
const ICONS: Record<string, LucideIcon> = {
  customers: Users, nutritionists: UserRound, categories: Tags, appointments: CalendarDays, reports: FileCheck2, products: Package, inventory: Boxes, orders: ShoppingBag, deliveries: Truck,
  payments: CreditCard, expenses: Receipt, finance: BarChart3, refunds: Undo2, settings: Settings, announcements: Megaphone, notifications: Bell, users: UserCog, roles: ShieldCheck, locations: MapPin,
  packages: Gift, content: FileText, audit: ScrollText, messages: MessageSquare, 'meal-plans': Salad, progress: TrendingUp, assessment: ClipboardList, assessments: ClipboardList, profile: User, shop: Store,
  calendar: Calendar, availability: Clock, consultations: Stethoscope,
};
function iconFor(href: string): LucideIcon {
  const parts = href.split('?')[0]!.split('/').filter(Boolean);
  if (parts.length === 1) return parts[0] === 'account' ? Home : LayoutDashboard;
  if (href === '/nutritionists') return Search;
  return ICONS[parts[parts.length - 1]!] ?? Circle;
}

export function PortalShell({ title, nav, user, children }: { title: string; nav: NavItem[]; user: { id: string; name: string; email: string; unread: number }; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { setCollapsed(localStorage.getItem('portal-sidebar') === 'collapsed'); }, []);
  const toggle = () => setCollapsed((c) => { localStorage.setItem('portal-sidebar', c ? 'open' : 'collapsed'); return !c; });

  const Nav = ({ rail }: { rail: boolean }) => (
    <nav aria-label={`${title} navigation`} className="portal-scroll min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-3">
      {nav.map((n) => {
        const active = n.href === path || (n.href.split('/').length > 2 && path.startsWith(n.href));
        const Icon = iconFor(n.href);
        return (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} title={rail ? n.label : undefined}
            className={clsx('group flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors', rail ? 'justify-center px-0' : 'px-3', active ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white')}>
            <Icon size={18} aria-hidden className="shrink-0" />
            <span className={rail ? 'sr-only' : 'truncate'}>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
  const Foot = ({ rail }: { rail: boolean }) => (
    <div className="shrink-0 border-t border-white/10 p-3">
      <div className={clsx('flex items-center gap-3', rail && 'justify-center')}><Avatar name={user.name} size={36} />{!rail && <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{user.name}</p><p className="truncate text-xs text-white/60">{title}</p></div>}</div>
      <form action={logoutAction}><button title="Sign out" className={clsx('mt-2 flex w-full items-center gap-2 rounded-lg py-2 text-sm text-white/80 hover:bg-white/10', rail ? 'justify-center' : 'px-3')}><LogOut size={16} aria-hidden />{rail ? <span className="sr-only">Sign out</span> : 'Sign out'}</button></form>
    </div>
  );
  return (
    <div className={clsx('min-h-screen bg-surface transition-[grid-template-columns] duration-300 ease-out lg:grid', collapsed ? 'lg:grid-cols-[4.75rem_1fr]' : 'lg:grid-cols-[17rem_1fr]')}>
      <aside className="sticky top-0 hidden h-screen min-h-0 flex-col overflow-hidden bg-brand-deep lg:flex">
        <div className={clsx('flex shrink-0 items-center py-4', collapsed ? 'flex-col gap-3 px-2' : 'justify-between px-5')}>
          <Link href="/" className="flex items-center gap-2.5" title="Back to website"><LogoMark className="h-9 w-9" />{!collapsed && <span className="font-bold text-white">Diet Aid</span>}</Link>
          <button onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white">{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        </div>
        <Nav rail={collapsed} /><Foot rail={collapsed} />
      </aside>
      <div className="flex items-center justify-between bg-brand-deep px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2"><LogoMark className="h-8 w-8" /><span className="font-bold text-white">Diet Aid</span></Link>
        <button aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)} className="rounded p-2 text-white">{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {open && <div className="flex max-h-[calc(100dvh-3.5rem)] flex-col bg-brand-deep lg:hidden"><Nav rail={false} /><Foot rail={false} /></div>}
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8"><div className="mb-2 flex justify-end"><NotificationBell userId={user.id} initial={user.unread} /></div>{children}</main>
    </div>
  );
}

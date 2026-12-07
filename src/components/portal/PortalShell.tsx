'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { LogOut, Menu, X } from 'lucide-react';
import { LogoMark } from '@/components/site/Logo';
import { Avatar } from '@/components/ui';
import { logoutAction } from '@/app/(auth)/actions';
import { NotificationBell } from './NotificationBell';

export type NavItem = { href: string; label: string };
export function PortalShell({ title, nav, user, children }: { title: string; nav: NavItem[]; user: { id: string; name: string; email: string; unread: number }; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const Nav = (
    <nav aria-label={`${title} navigation`} className="flex-1 space-y-1 px-3 py-4">
      {nav.map((n) => {
        const active = n.href === path || (n.href.split('/').length > 2 && path.startsWith(n.href));
        return <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
          className={clsx('block rounded-lg px-3 py-2.5 text-sm font-medium transition', active ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white')}>{n.label}</Link>;
      })}
    </nav>
  );
  const Foot = (
    <div className="border-t border-white/10 p-4">
      <div className="flex items-center gap-3"><Avatar name={user.name} size={36} /><div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{user.name}</p><p className="truncate text-xs text-white/60">{title}</p></div></div>
      <form action={logoutAction}><button className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/80 hover:bg-white/10"><LogOut size={16} /> Sign out</button></form>
    </div>
  );
  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-brand-deep lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-5 py-5"><LogoMark className="h-9 w-9" /><span className="font-bold text-white">Diet Aid</span></Link>{Nav}{Foot}
      </aside>
      <div className="flex items-center justify-between bg-brand-deep px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2"><LogoMark className="h-8 w-8" /><span className="font-bold text-white">Diet Aid</span></Link>
        <button aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)} className="rounded p-2 text-white">{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {open && <div className="bg-brand-deep lg:hidden">{Nav}{Foot}</div>}
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8"><div className="mb-2 flex justify-end"><NotificationBell userId={user.id} initial={user.unread} /></div>{children}</main>
    </div>
  );
}

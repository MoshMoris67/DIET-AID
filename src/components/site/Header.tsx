'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { ButtonLink } from '@/components/ui';

const NAV = [['Home', '/'], ['About Us', '/about'], ['Services', '/services'], ['Our Nutritionists', '/nutritionists'], ['Shop', '/shop'], ['Contact', '/contact']] as const;

export function Header({ account }: { account: { name: string; href: string } | null }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {NAV.map(([label, href]) => <Link key={href} href={href} className="text-sm font-medium text-ink hover:text-brand">{label}</Link>)}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          {account ? <Link href={account.href} className="text-sm font-semibold text-brand hover:underline">My dashboard</Link> : <Link href="/login" className="text-sm font-semibold text-brand hover:underline">Login</Link>}
          <ButtonLink href="/nutritionists" size="sm">Book Consultation</ButtonLink>
        </div>
        <button className="rounded-lg p-2 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <nav aria-label="Mobile" className="border-t border-line bg-white lg:hidden">
          <div className="container-page flex flex-col py-3">
            {NAV.map(([label, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-base font-medium hover:bg-brand-soft">{label}</Link>)}
            <Link href={account ? account.href : '/login'} onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-base font-semibold text-brand hover:bg-brand-soft">{account ? 'My dashboard' : 'Login'}</Link>
            <ButtonLink href="/nutritionists" className="mt-2" onClick={() => setOpen(false)}>Book Consultation</ButtonLink>
          </div>
        </nav>
      )}
    </header>
  );
}

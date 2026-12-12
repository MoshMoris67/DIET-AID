'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown, Menu, ShoppingCart, X } from 'lucide-react';
import { Logo } from './Logo';
import { ButtonLink } from '@/components/ui';

const NAV = [['Home', '/'], ['About Us', '/about'], ['Services', '/services'], ['Our Nutritionists', '/nutritionists'], ['Shop', '/shop'], ['Contact', '/contact']] as const;
const SERVICES = [['Nutrition consultations', '/services#consultations'], ['Nutritional assessments', '/services#assessments'], ['Weight management', '/services#weight'], ['Personalised meal plans', '/services#meal-plans'], ['Wellness coaching', '/services#coaching'], ['Dietary consultations', '/services#dietary']] as const;

export function Header({ account, cartCount = 0 }: { account: { name: string; href: string } | null; cartCount?: number }) {
  const path = usePathname(); const [open, setOpen] = useState(false); const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const on = () => setScrolled(window.scrollY > 12); on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on); }, []);
  useEffect(() => { setOpen(false); }, [path]);
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  return (
    <header className={clsx('sticky top-0 z-40 transition-all duration-300', scrolled ? 'bg-cream/90 shadow-[0_6px_24px_-12px_rgb(16_75_52/0.25)] backdrop-blur-md' : 'bg-cream/0')}>
      <div className={clsx('container-page flex items-center justify-between gap-4 transition-all duration-300', scrolled ? 'h-16' : 'h-20')}>
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {NAV.map(([label, href]) => href === '/services' ? (
            <div key={href} className="group relative">
              <Link href={href} aria-current={active(href) ? 'page' : undefined} className="link-underline inline-flex items-center gap-1 py-2 text-sm font-medium text-ink transition-colors hover:text-brand">{label}<ChevronDown size={14} aria-hidden className="transition-transform duration-300 group-hover:rotate-180 group-focus-within:rotate-180" /></Link>
              <div className="invisible absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition-all duration-300 ease-out group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <ul className="rounded-2xl border border-line bg-white p-2 shadow-lift">{SERVICES.map(([l, h]) => <li key={h}><Link href={h} className="block rounded-xl px-3.5 py-2.5 text-sm text-ink transition-colors hover:bg-brand-soft hover:text-brand-deep">{l}</Link></li>)}</ul>
              </div>
            </div>
          ) : <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className="link-underline py-2 text-sm font-medium text-ink transition-colors hover:text-brand">{label}</Link>)}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <Link href="/cart" aria-label={`Cart, ${cartCount} items`} className="relative rounded-full p-2.5 text-ink transition-colors hover:bg-brand-soft"><ShoppingCart size={20} />{cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-citrus px-1 text-[10px] font-bold text-white">{cartCount}</span>}</Link>
          {account ? <Link href={account.href} className="link-underline text-sm font-semibold text-brand">My dashboard</Link> : <Link href="/login" className="link-underline text-sm font-semibold text-brand">Login</Link>}
          <ButtonLink href="/nutritionists" size="sm">Book Consultation</ButtonLink>
        </div>
        <button className="rounded-lg p-2 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={24} /> : <Menu size={24} />}</button>
      </div>
      <nav aria-label="Mobile" className={clsx('grid overflow-hidden border-t border-line bg-cream transition-[grid-template-rows,opacity] duration-300 ease-out lg:hidden', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] border-transparent opacity-0')} aria-hidden={!open} inert={!open}>
        <div className="min-h-0 overflow-hidden"><div className="container-page flex flex-col py-3">
          {NAV.map(([label, href]) => <Link key={href} href={href} tabIndex={open ? 0 : -1} aria-current={active(href) ? 'page' : undefined} className={clsx('rounded-xl px-3 py-3 text-base font-medium transition-colors hover:bg-brand-soft', active(href) && 'bg-brand-soft text-brand-deep')}>{label}</Link>)}
          <Link href="/cart" tabIndex={open ? 0 : -1} className="rounded-xl px-3 py-3 text-base font-medium hover:bg-brand-soft">Cart{cartCount > 0 ? ` (${cartCount})` : ''}</Link>
          <Link href={account ? account.href : '/login'} tabIndex={open ? 0 : -1} className="rounded-xl px-3 py-3 text-base font-semibold text-brand hover:bg-brand-soft">{account ? 'My dashboard' : 'Login'}</Link>
          <ButtonLink href="/nutritionists" className="mt-2">Book Consultation</ButtonLink>
        </div></div>
      </nav>
    </header>
  );
}

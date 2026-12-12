import Link from 'next/link';

/** Text + leaf mark. Replace with the official logo asset when supplied (public/brand/logo.svg). */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="rgb(var(--brand))" />
      <path d="M20 31c-7-3-10-8-9-15 5 0 9 2 10 7 1-5 4-8 9-9 1 8-3 14-10 17z" fill="#fff" opacity=".95" />
      <path d="M20 31V19" stroke="rgb(var(--brand))" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <span className="transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-105"><LogoMark /></span>
      <span className="leading-tight">
        <span className={`display block text-xl ${light ? 'text-white' : 'text-brand-deep'}`}>Diet Aid</span>
        <span className={`block text-[11px] font-medium tracking-wide ${light ? 'text-white/80' : 'text-ink-muted'}`}>Nutrition Consultants</span>
      </span>
    </Link>
  );
}

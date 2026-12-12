import clsx from 'clsx';
import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode, AnchorHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'gold' | 'ghost' | 'danger' | 'citrus';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-deep shadow-sm',
  citrus: 'bg-citrus text-white hover:brightness-95 shadow-sm',
  secondary: 'border border-brand/40 bg-white text-brand hover:bg-brand-soft',
  gold: 'bg-gold text-ink hover:brightness-95 shadow-sm',
  ghost: 'text-brand hover:bg-brand-soft',
  danger: 'bg-danger text-white hover:brightness-95',
};
const SIZES = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3 text-base' };
const base = 'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <button className={clsx(base, VARIANTS[variant], SIZES[size], className)} {...p} />;
}
export function ButtonLink({ variant = 'primary', size = 'md', className, href, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: keyof typeof SIZES }) {
  return <Link href={href} className={clsx(base, VARIANTS[variant], SIZES[size], className)} {...p} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  const scroll = Boolean(className?.includes('overflow-x-auto'));   // a horizontally scrollable table must be reachable by keyboard
  return <div className={clsx('rounded-xl2 border border-line bg-card p-5 shadow-card sm:p-6', className)} {...(scroll ? { tabIndex: 0, role: 'region', 'aria-label': 'Scrollable table' } : {})}>{children}</div>;
}

const TONES = {
  green: 'bg-brand-soft text-brand-deep', gold: 'bg-gold-soft text-[#7a5d12]', gray: 'bg-surface text-ink-muted ring-1 ring-line',
  red: 'bg-red-50 text-danger', amber: 'bg-amber-50 text-warn',
};
export function Badge({ tone = 'gray', children, className }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  return <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>{children}</span>;
}

export function Field({ label, error, hint, children, htmlFor }: { label: string; error?: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'success' | 'error' | 'warning'; children: ReactNode }) {
  const t = { info: 'border-brand/30 bg-brand-soft text-brand-deep', success: 'border-brand/30 bg-brand-soft text-brand-deep', error: 'border-danger/30 bg-red-50 text-danger', warning: 'border-gold/50 bg-gold-soft text-[#6b5210]' }[tone];
  return <div role={tone === 'error' ? 'alert' : 'status'} className={clsx('rounded-lg border px-4 py-3 text-sm', t)}>{children}</div>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl2 border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function NotConfigured({ what = 'The backend' }: { what?: string }) {
  return (
    <Alert tone="warning">
      <strong>{what} is not connected yet.</strong> Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (see <code>.env.example</code>) and apply the database migrations. No placeholder data is shown.
    </Alert>
  );
}

export function Avatar({ name, src, size = 48 }: { name: string; src?: string | null; size?: number }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span aria-label={name} className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-deep" style={{ width: size, height: size, fontSize: size / 2.8 }}>{ini}</span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}</div>
      {actions}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <Card className="!p-5">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-muted">{note}</p>}
    </Card>
  );
}

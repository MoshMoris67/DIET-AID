import { Logo } from '@/components/site/Logo';
import Link from 'next/link';
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-deep p-12 text-white lg:flex">
        <Logo light />
        <div><h2 className="text-4xl font-extrabold leading-tight text-white">Eat well.<br />Live better.</h2><p className="mt-4 max-w-sm text-white/80">Professional nutrition guidance, personalised meal plans and wellness products — in one place.</p></div>
        <p className="text-xs text-white/60">© Diet Aid Nutrition Consultants</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md"><div className="mb-8 lg:hidden"><Logo /></div>{children}
          <p className="mt-8 text-center text-xs text-ink-muted"><Link href="/" className="hover:underline">← Back to website</Link></p></div>
      </main>
    </div>
  );
}

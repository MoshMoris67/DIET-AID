import { Logo } from '@/components/site/Logo';
import { Photo } from '@/components/site/Photo';
import { loginBowl } from '@/assets/photos';
import Link from 'next/link';
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-cream lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-deep p-12 text-white lg:flex">
        <Photo src={loginBowl} alt="" priority sizes="50vw" className="absolute inset-0" zoom={false} />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand-deep via-brand-deep/55 to-brand-deep/20" />
        <div className="relative"><Logo light /></div>
        <div className="relative animate-fade-up"><h2 className="display text-5xl leading-[1.05] text-white">Eat well.<br /><span className="italic text-gold-bright">Live better.</span></h2><p className="mt-4 max-w-sm text-white/85">Professional nutrition guidance, personalised meal plans and wellness products, in one place.</p></div>
        <p className="relative text-xs text-white/70">© Diet Aid Nutrition Consultants</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md"><div className="mb-8 lg:hidden"><Logo /></div>{children}
          <p className="mt-8 text-center text-xs text-ink-muted"><Link href="/" className="link-underline">← Back to website</Link></p></div>
      </main>
    </div>
  );
}

import Link from 'next/link';
import { Logo } from './Logo';
import { getPublicSettings } from '@/lib/data/public';
import { Photo } from './Photo';
import { spread } from '@/assets/photos';

type Contact = { email?: string | null; phone?: string | null; whatsapp?: string | null; address?: string | null };
export async function Footer() {
  const s = await getPublicSettings();
  const c = (s['site.contact'] ?? {}) as Contact;
  return (
    <footer className="relative mt-auto overflow-hidden bg-brand-deep text-white">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 opacity-[0.12] lg:block"><Photo src={spread} alt="" className="h-full w-full" zoom={false} sizes="33vw" /></div>
      <div className="container-page relative grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/80">Professional nutrition consultations, personalised meal plans and wellness products — online and in person across Uganda, and online worldwide.</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gold-bright">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/85">
            {[['Services', '/services'], ['Our Nutritionists', '/nutritionists'], ['Shop', '/shop'], ['About Us', '/about'], ['Contact', '/contact'], ['Privacy notice', '/privacy']].map(([l, h]) => <li key={h}><Link className="transition-colors hover:text-white hover:underline" href={h!}>{l}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-gold-bright">Contact</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-white/85">
            {c.email && <li><a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a></li>}
            {c.phone && <li><a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a></li>}
            {c.address && <li>{c.address}</li>}
            {!c.email && !c.phone && !c.address && <li className="text-white/60">Contact details are set by the administrator in Site content.</li>}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-white/10 py-5 text-center text-xs text-white/60">© {new Date().getFullYear()} Diet Aid Nutrition Consultants. Nutrition guidance is not a substitute for emergency or medical care.</div>
    </footer>
  );
}

import type { Metadata } from 'next';
import { Mail, Phone, MessageCircle, MapPin, Clock } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { Photo } from '@/components/site/Photo';
import { Reveal } from '@/components/motion/Reveal';
import { citrus } from '@/assets/photos';
import { getPublicSettings } from '@/lib/data/public';
export const metadata: Metadata = { title: 'Contact' };
export default async function Contact() {
  const s = await getPublicSettings();
  const c = (s['site.contact'] ?? {}) as { email?: string; phone?: string; whatsapp?: string; address?: string; hours?: string };
  const rows = [[Mail, 'Email', c.email, c.email && `mailto:${c.email}`], [Phone, 'Phone', c.phone, c.phone && `tel:${c.phone}`], [MessageCircle, 'WhatsApp', c.whatsapp, c.whatsapp && `https://wa.me/${c.whatsapp.replace(/\D/g, '')}`], [MapPin, 'Location', c.address, null], [Clock, 'Hours', c.hours, null]] as const;
  const any = rows.some(([, , v]) => v);
  return (
    <>
      <PageHero eyebrow="Contact" title="Get in touch" image={citrus} alt="Fresh citrus fruit">
        Consultations are held online or at a location arranged with you. We do not operate a walk-in nutrition centre.
      </PageHero>
      <section className="section"><div className="container-page max-w-3xl"><Reveal>
        {any ? <dl className="divide-y divide-line overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line">{rows.filter(([, , v]) => v).map(([Icon, k, v, href]) => <div key={k} className="group flex items-center gap-4 p-5 transition-colors hover:bg-cream"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-white"><Icon size={20} aria-hidden /></span><div><dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{k}</dt><dd className="mt-0.5 text-lg font-medium">{href ? <a className="link-underline text-brand" href={href}>{v}</a> : v}</dd></div></div>)}</dl>
          : <p className="rounded-3xl border border-dashed border-line bg-surface p-8 text-ink-muted">Contact details have not been published yet. The administrator can add them under Admin → Site content.</p>}
      </Reveal></div></section>
    </>
  );
}

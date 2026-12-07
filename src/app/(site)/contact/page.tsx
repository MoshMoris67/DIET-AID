import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { getPublicSettings } from '@/lib/data/public';
export const metadata: Metadata = { title: 'Contact' };
export default async function Contact() {
  const s = await getPublicSettings();
  const c = (s['site.contact'] ?? {}) as { email?: string; phone?: string; whatsapp?: string; address?: string; hours?: string };
  const rows = [['Email', c.email, c.email && `mailto:${c.email}`], ['Phone', c.phone, c.phone && `tel:${c.phone}`], ['WhatsApp', c.whatsapp, c.whatsapp && `https://wa.me/${c.whatsapp.replace(/\D/g, '')}`], ['Location', c.address, null], ['Hours', c.hours, null]] as const;
  const any = rows.some(([, v]) => v);
  return (
    <div className="section"><div className="container-page max-w-3xl">
      <p className="eyebrow">Contact</p><h1 className="mt-2 text-4xl font-bold">Get in touch</h1>
      <p className="mt-3 text-ink-muted">Consultations are held online or at a location arranged with you. We do not operate a walk-in nutrition centre.</p>
      <Card className="mt-8">
        {any ? <dl className="divide-y divide-line">{rows.filter(([, v]) => v).map(([k, v, href]) => <div key={k} className="flex gap-4 py-3 first:pt-0 last:pb-0"><dt className="w-24 shrink-0 text-sm text-ink-muted">{k}</dt><dd className="text-sm font-medium">{href ? <a className="text-brand hover:underline" href={href}>{v}</a> : v}</dd></div>)}</dl>
        : <p className="text-sm text-ink-muted">Contact details have not been published yet. The administrator can add them under Settings → Site content.</p>}
      </Card>
    </div></div>
  );
}

import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { getPublicSettings } from '@/lib/data/public';
export const metadata: Metadata = { title: 'About Us' };
export default async function About() {
  const s = await getPublicSettings();
  const about = (s['site.about'] ?? {}) as { headline?: string; body?: string | null };
  return (
    <div className="section"><div className="container-page max-w-3xl">
      <p className="eyebrow">About us</p><h1 className="mt-2 text-4xl font-bold">{about.headline ?? 'About Diet Aid Nutrition Consultants'}</h1>
      <p className="mt-5 text-ink-muted">Diet Aid Nutrition Consultants is a nutrition and wellness consultancy serving customers across Uganda and, through online consultations, around the world. We offer nutrition consultations, weight management programmes, personalised meal planning, wellness coaching and nutritional products.</p>
      {about.body ? <div className="mt-5 whitespace-pre-line text-ink-muted">{about.body}</div> : <div className="mt-6"><Card className="border-dashed !shadow-none"><p className="text-sm text-ink-muted">Our story, mission and team details will be published here by the administrator (Settings → Site content).</p></Card></div>}
    </div></div>
  );
}

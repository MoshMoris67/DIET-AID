import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui';
import { PageHero } from '@/components/site/PageHero';
import { Photo } from '@/components/site/Photo';
import { Reveal } from '@/components/motion/Reveal';
import { aboutBreakfast, greens, berriesWhite } from '@/assets/photos';
import { getPublicSettings } from '@/lib/data/public';
export const metadata: Metadata = { title: 'About Us' };
export default async function About() {
  const s = await getPublicSettings();
  const about = (s['site.about'] ?? {}) as { headline?: string; body?: string | null };
  return (
    <>
      <PageHero eyebrow="About us" title={about.headline ?? 'About Diet Aid Nutrition Consultants'} image={aboutBreakfast} alt="A healthy breakfast table with fresh fruit" />
      <section className="section"><div className="container-page grid items-start gap-12 lg:grid-cols-[1.2fr_1fr]">
        <Reveal>
          <p className="display text-2xl leading-snug sm:text-3xl">Diet Aid Nutrition Consultants is a nutrition and wellness consultancy serving customers across Uganda and, through online consultations, around the world.</p>
          <p className="mt-6 text-lg leading-relaxed text-ink-muted">We offer nutrition consultations, weight management programmes, personalised meal planning, wellness coaching and nutritional products.</p>
          {about.body ? <div className="mt-6 whitespace-pre-line text-lg leading-relaxed text-ink-muted">{about.body}</div>
            : <p className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-ink-muted">Our story, mission and team details will be published here by the administrator (Admin → Site content).</p>}
          <ButtonLink href="/nutritionists" size="lg" className="mt-8">Meet our nutritionists <ArrowRight size={18} aria-hidden /></ButtonLink>
        </Reveal>
        <Reveal variant="right"><div className="grid grid-cols-2 gap-4">
          <Photo src={greens} alt="Fresh leafy greens" className="group mt-10 aspect-[3/4] rounded-[3rem_1rem_3rem_1rem] shadow-card" sizes="(min-width: 1024px) 20vw, 45vw" />
          <Photo src={berriesWhite} alt="Fresh berries" className="group aspect-[3/4] rounded-[1rem_3rem_1rem_3rem] shadow-card" sizes="(min-width: 1024px) 20vw, 45vw" />
        </div></Reveal>
      </div></section>
    </>
  );
}

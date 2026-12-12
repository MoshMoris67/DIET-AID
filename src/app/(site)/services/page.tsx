import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui';
import { PageHero } from '@/components/site/PageHero';
import { Photo } from '@/components/site/Photo';
import { Reveal } from '@/components/motion/Reveal';
import { consult, assess, weight, mealPlan, coaching, family, spread, saladPlate, flatlayGreen } from '@/assets/photos';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Services' };
const SERVICES = [
  { id: 'consultations', label: 'One-to-one', title: 'Professional nutrition consultations', text: 'Individual sessions with a qualified nutritionist to understand your needs and agree a plan that fits your life.', img: consult, alt: 'Friends talking through a plan together over a tablet' },
  { id: 'assessments', label: 'Your starting point', title: 'Nutritional assessments', text: 'A structured assessment of your measurements, habits, allergies, activity and goals, completed before your first session.', img: assess, alt: 'A health professional reviewing a client assessment' },
  { id: 'weight', label: 'Sustainable change', title: 'Weight management programmes', text: 'Structured support for healthy, sustainable weight management, including a package of four weekly consultations.', img: weight, alt: 'A woman exercising outdoors' },
  { id: 'meal-plans', label: 'Eat with intention', title: 'Personalised meal planning', text: 'Meal plans created by your nutritionist from your assessment, which you can view, download or print.', img: mealPlan, alt: 'Fresh ingredients laid out for a meal plan' },
  { id: 'coaching', label: 'Everyday habits', title: 'Wellness coaching', text: 'Ongoing guidance and accountability to build healthier everyday habits that last.', img: coaching, alt: 'Friends enjoying a healthy outdoor morning' },
  { id: 'dietary', label: 'For every table', title: 'Dietary consultations', text: 'Support for specific dietary requirements, for individuals, athletes and families.', img: family, alt: 'A couple cooking a healthy meal together' },
];
export default async function Services() {
  let durations: { name: string; duration_minutes: number }[] = [];
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const { data } = await supabase.from('consultation_services').select('name,duration_minutes').eq('active', true).order('sort_order');
    durations = data ?? [];
  }
  return (
    <>
      <PageHero eyebrow="Services" title="How we can help" image={spread} alt="A table of fresh, colourful healthy food">
        Consultations are delivered online by video, by telephone, or in person at your preferred premises or an agreed meeting location.
      </PageHero>
      <section className="section"><div className="container-page space-y-16 sm:space-y-24">
        {SERVICES.map((sv, i) => (
          <div key={sv.id} id={sv.id} className="group grid scroll-mt-24 items-center gap-8 md:grid-cols-2 md:gap-14">
            <Reveal variant={i % 2 ? 'right' : 'left'} className={i % 2 ? 'md:order-2' : ''}>
              <Photo src={sv.img} alt={sv.alt} className={`aspect-[5/4] shadow-card ${i % 2 ? 'rounded-[5rem_1.5rem_5rem_1.5rem]' : 'rounded-[1.5rem_5rem_1.5rem_5rem]'}`} />
            </Reveal>
            <Reveal delay={120}>
              <p className="inline-block rounded-full bg-citrus-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#8a4a12]">{sv.label}</p>
              <h2 className="display mt-4 text-3xl sm:text-4xl">{sv.title}</h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-muted">{sv.text}</p>
              <Link href="/nutritionists" className="link-underline mt-6 inline-flex items-center gap-1.5 font-semibold text-brand">Book with a nutritionist <ArrowRight size={16} aria-hidden /></Link>
            </Reveal>
          </div>
        ))}
        <div className="group grid items-center gap-8 md:grid-cols-2 md:gap-14">
          <Reveal variant="left"><Photo src={saladPlate} alt="A fresh salad plate" className="aspect-[5/4] rounded-[1.5rem_5rem_1.5rem_5rem] shadow-card" /></Reveal>
          <Reveal delay={120}>
            <p className="inline-block rounded-full bg-citrus-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#8a4a12]">Keep going</p>
            <h2 className="display mt-4 text-3xl sm:text-4xl">Follow-ups &amp; wellness products</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-muted">Review your progress and adjust your plan with shorter follow-up sessions, and choose selected wellness products from our online shop.</p>
            <Link href="/shop" className="link-underline mt-6 inline-flex items-center gap-1.5 font-semibold text-brand">Visit the shop <ArrowRight size={16} aria-hidden /></Link>
          </Reveal>
        </div>
      </div></section>
      <section className="relative isolate overflow-hidden bg-brand-deep py-16 text-center text-white">
        <div aria-hidden className="absolute inset-0 -z-10 opacity-25"><Photo src={flatlayGreen} alt="" sizes="100vw" className="h-full w-full" zoom={false} /></div>
        <div className="container-page"><Reveal>
          {durations.length > 0 && <p className="mb-6 text-sm text-white/80">Session lengths: {durations.map((d) => `${d.name}: ${d.duration_minutes} minutes`).join(' · ')}.</p>}
          <h2 className="display text-4xl text-white">Ready when you are</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3"><ButtonLink href="/nutritionists" variant="gold" size="lg">Book a Consultation</ButtonLink><ButtonLink href="/shop" variant="secondary" size="lg">Visit the shop</ButtonLink></div>
        </Reveal></div>
      </section>
    </>
  );
}

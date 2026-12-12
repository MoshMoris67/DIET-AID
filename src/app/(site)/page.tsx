import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarCheck, ClipboardList, HeartPulse, ShieldCheck, Video, Apple, Check } from 'lucide-react';
import { ButtonLink, NotConfigured } from '@/components/ui';
import { NutritionistCard, ProductCard } from '@/components/site/Cards';
import { Photo } from '@/components/site/Photo';
import { Reveal, RevealWords } from '@/components/motion/Reveal';
import { Parallax } from '@/components/motion/Parallax';
import { Accordion } from '@/components/motion/Accordion';
import { heroBowl, heroSalad, citrus, blueberries, avocado, consult, assess, weight, mealPlan, coaching, flatlayGreen, shelves, fruitBowl, saladBar } from '@/assets/photos';
import { getCategories, getNutritionists, getProducts, getPublicSettings } from '@/lib/data/public';
import { isSupabaseConfigured } from '@/lib/env';
import { formatMoney } from '@/lib/format';

type Faq = { q: string; a: string };
const SERVICES = [
  { id: 'consultations', label: 'One-to-one', title: 'Nutrition consultations', text: 'Sit down with a qualified nutritionist, online, by phone or in person, and leave with a plan that fits your life.', img: consult, alt: 'Friends talking through a plan together over a tablet' },
  { id: 'assessments', label: 'Your starting point', title: 'Nutritional assessments', text: 'A structured review of your health, habits and goals, so every recommendation starts from you.', img: assess, alt: 'A health professional reviewing information on a phone' },
  { id: 'weight', label: 'Sustainable change', title: 'Weight management', text: 'Practical programmes built around your routine, with follow-ups that keep you moving forward.', img: weight, alt: 'A woman exercising outdoors' },
  { id: 'meal-plans', label: 'Eat with intention', title: 'Personalised meal plans', text: 'Meal plans shaped around your preferences, allergies and targets, ready to follow or print.', img: mealPlan, alt: 'Fresh ingredients laid out on a chopping board' },
];

export default async function Home() {
  const [categories, featured, products, s] = await Promise.all([getCategories(), getNutritionists({ limit: 3 }), getProducts({ limit: 4 }), getPublicSettings()]);
  const deposit = Number(s['booking.deposit_percent'] ?? 50);
  const hours = Number(s['booking.cancellation_window_hours'] ?? 24);
  const configuredFaqs = (Array.isArray(s['site.faqs']) ? s['site.faqs'] : []) as Faq[];
  const faqs: Faq[] = configuredFaqs.length ? configuredFaqs : [
    { q: 'How do I book a consultation?', a: 'Choose a nutritionist, pick a consultation type, date and time, complete a short assessment and pay the deposit to confirm.' },
    { q: 'How much do I pay to confirm my booking?', a: `A ${deposit}% deposit confirms your appointment. The remaining balance is paid before the consultation.` },
    { q: 'Can I cancel or reschedule?', a: `Yes. At least ${hours} hours before your appointment you can cancel or reschedule without an additional charge.` },
    { q: 'What consultation types are available?', a: 'Online video, telephone and physical consultations (at your preferred premises or an agreed meeting location). Availability depends on the nutritionist.' },
    { q: 'Can I consult from outside Uganda?', a: 'Yes. Online consultations are available to international customers.' },
  ];
  const testimonials = (Array.isArray(s['site.testimonials']) ? s['site.testimonials'] : []) as { quote: string; name: string }[];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-cream">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-brand-soft/70 blur-3xl" />
        <div className="container-page relative grid items-center gap-12 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pb-24 lg:pt-20">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-brand shadow-sm ring-1 ring-line"><span className="h-1.5 w-1.5 rounded-full bg-citrus" />Nutrition care · Uganda &amp; online</p>
            <h1 className="display mt-6 text-[2.9rem] leading-[1.02] text-ink sm:text-6xl lg:text-[4.6rem]">Eat well.<br /><span className="relative inline-block italic text-brand">Live better.
              <svg aria-hidden viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-1 left-0 h-3 w-full text-citrus"><path d="M2 9 C 60 2, 140 2, 298 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray="320" className="animate-draw" /></svg></span></h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-muted">Professional guidance from qualified nutritionists: personalised consultations, meal plans and wellness products, for you and your family.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/nutritionists" size="lg">Book a Consultation <ArrowRight size={18} aria-hidden /></ButtonLink>
              <ButtonLink href="/shop" variant="secondary" size="lg">Explore Products</ButtonLink>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-ink-muted">
              {['Verified nutritionists', 'Online, phone or in person', 'Private by design'].map((t) => <li key={t} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white"><Check size={12} aria-hidden /></span>{t}</li>)}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <Parallax speed={0.05}>
              <div className="group relative animate-scale-in">
                <Photo src={heroBowl} alt="A colourful smoothie bowl topped with avocado, orange, kiwi and berries" priority sizes="(min-width: 1024px) 45vw, 90vw" className="aspect-[4/4.6] rounded-[2.5rem_8rem_2.5rem_8rem] shadow-lift" />
              </div>
            </Parallax>
            <div className="group absolute -bottom-8 -left-3 w-[42%] animate-fade-up [animation-delay:250ms] sm:-left-8">
              <Photo src={heroSalad} alt="A fresh salad with pomegranate and leafy greens" sizes="20vw" className="aspect-[3/4] rounded-[2rem_2rem_2rem_5rem] shadow-lift ring-[6px] ring-cream" />
            </div>
            <div className="absolute -right-2 top-8 h-24 w-24 animate-float sm:-right-6 sm:h-32 sm:w-32"><Photo src={citrus} alt="" sizes="140px" className="h-full w-full rounded-full shadow-lift ring-4 ring-cream" zoom={false} /></div>
            <div className="absolute -top-4 left-[18%] h-16 w-16 animate-float-slow sm:h-20 sm:w-20"><Photo src={blueberries} alt="" sizes="90px" className="h-full w-full rounded-full shadow-lift ring-4 ring-cream" zoom={false} /></div>
            <div className="absolute -bottom-4 right-[8%] h-20 w-20 animate-float-fast sm:h-24 sm:w-24"><Photo src={avocado} alt="" sizes="110px" className="h-full w-full rounded-full shadow-lift ring-4 ring-cream" zoom={false} /></div>
            <div className="absolute bottom-24 right-0 hidden rounded-2xl bg-white px-4 py-3 shadow-lift ring-1 ring-line sm:block"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Your plan</p><p className="display text-lg text-brand-deep">Made for you</p></div>
          </div>
        </div>
      </section>

      {/* SERVICES: editorial, alternating */}
      <section className="section">
        <div className="container-page">
          <Reveal><p className="eyebrow">What we do</p></Reveal>
          <h2 className="display mt-3 max-w-2xl text-4xl sm:text-5xl"><RevealWords text="Nutrition care built around you" /></h2>
          <div className="mt-14 space-y-16 sm:space-y-24">
            {SERVICES.map((sv, i) => (
              <div key={sv.id} className="group grid items-center gap-8 md:grid-cols-2 md:gap-14">
                <Reveal variant={i % 2 ? 'right' : 'left'} className={i % 2 ? 'md:order-2' : ''}>
                  <Photo src={sv.img} alt={sv.alt} className={i % 2 ? 'aspect-[5/4] rounded-[5rem_1.5rem_5rem_1.5rem] shadow-card' : 'aspect-[5/4] rounded-[1.5rem_5rem_1.5rem_5rem] shadow-card'} />
                </Reveal>
                <Reveal delay={120}>
                  <p className="inline-block rounded-full bg-citrus-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#8a4a12]">{sv.label}</p>
                  <h3 className="display mt-4 text-3xl sm:text-4xl">{sv.title}</h3>
                  <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-muted">{sv.text}</p>
                  <Link href={`/services#${sv.id}`} className="link-underline mt-6 inline-flex items-center gap-1.5 font-semibold text-brand">Learn more <ArrowUpRight size={16} aria-hidden /></Link>
                </Reveal>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FRUIT BAND */}
      <section className="relative isolate overflow-hidden bg-brand-deep py-24 text-white sm:py-32">
        <div aria-hidden className="absolute inset-0 -z-10 opacity-30"><Photo src={flatlayGreen} alt="" sizes="100vw" className="h-full w-full" zoom={false} /></div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-brand-deep/80" />
        <div className="container-page text-center">
          <Reveal><p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-bright">Our approach</p></Reveal>
          <h2 className="display mx-auto mt-4 max-w-3xl text-4xl text-white sm:text-6xl"><RevealWords text="Good nutrition is personal, practical and enjoyable." /></h2>
          <Reveal delay={200}><p className="mx-auto mt-6 max-w-xl text-lg text-white/80">We start with who you are, what you eat and what you want to achieve, then build guidance you can actually live with.</p></Reveal>
        </div>
      </section>

      {/* CARE LEVELS + FEATURED */}
      <section className="section bg-surface">
        <div className="container-page">
          <Reveal><p className="eyebrow">Our nutritionists</p></Reveal>
          <h2 className="display mt-3 max-w-2xl text-4xl sm:text-5xl"><RevealWords text="Choose the level of care that fits" /></h2>
          {!isSupabaseConfigured && <div className="mt-6"><NotConfigured /></div>}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {categories.map((c, i) => (
              <Reveal key={c.id} delay={i * 90}>
                <div className={`group relative flex h-full flex-col overflow-hidden rounded-3xl p-7 shadow-card ring-1 transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift ${c.key === 'premium' ? 'bg-brand-deep text-white ring-gold/50' : 'bg-white ring-line'}`}>
                  <p className={`text-xs font-bold uppercase tracking-[0.14em] ${c.key === 'premium' ? 'text-gold-bright' : 'text-brand'}`}>{c.name}</p>
                  <p className={`display mt-4 text-4xl ${c.key === 'premium' ? 'text-white' : 'text-brand-deep'}`}>{formatMoney(c.consultation_fee, c.currency)}</p>
                  <p className={`text-sm ${c.key === 'premium' ? 'text-white/70' : 'text-ink-muted'}`}>per consultation</p>
                  <p className={`mt-5 flex-1 leading-relaxed ${c.key === 'premium' ? 'text-white/85' : 'text-ink-muted'}`}>{c.description}</p>
                  <Link href={`/nutritionists?category=${c.key}`} className={`mt-6 inline-flex items-center gap-1.5 font-semibold ${c.key === 'premium' ? 'text-gold-bright' : 'text-brand'}`}>Browse {c.name} <ArrowRight size={16} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" /></Link>
                </div>
              </Reveal>
            ))}
          </div>
          {featured.length > 0 && (
            <>
              <Reveal><h3 className="display mt-20 text-3xl">Meet our nutritionists</h3></Reveal>
              <div className="mt-8 grid gap-6 md:grid-cols-3">{featured.map((n, i) => <Reveal key={n.id} delay={i * 90}><NutritionistCard n={n} /></Reveal>)}</div>
            </>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="section">
        <div className="container-page grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <Reveal variant="left"><div className="relative">
            <Photo src={coaching} alt="Friends enjoying a healthy outdoor morning" className="group aspect-[4/5] rounded-[8rem_2rem_2rem_2rem] shadow-card" sizes="(min-width: 1024px) 40vw, 90vw" />
            <div className="absolute -bottom-6 -right-2 hidden w-40 animate-float-slow sm:block"><Photo src={fruitBowl} alt="" sizes="160px" className="aspect-square rounded-full shadow-lift ring-[6px] ring-white" zoom={false} /></div>
          </div></Reveal>
          <div>
            <Reveal><p className="eyebrow">How it works</p></Reveal>
            <h2 className="display mt-3 text-4xl sm:text-5xl"><RevealWords text="From first booking to lasting habits" /></h2>
            <ol className="mt-10 space-y-6">
              {[[CalendarCheck, 'Choose a nutritionist and a time', 'Browse profiles, compare and pick a slot that suits you.'], [ClipboardList, 'Complete a short assessment', 'Tell us about your health, habits and goals before you meet.'], [Video, 'Consult your way', 'Secure online video, telephone, or in person where you prefer.'], [Apple, 'Receive your plan', 'Get your approved report and personalised meal plan to follow and track.']].map(([Icon, t, d], i) => {
                const I = Icon as typeof Apple;
                return <Reveal as="li" key={i} delay={i * 80} className="flex gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-sm"><I size={20} aria-hidden /></span><span><span className="block text-lg font-semibold">{t as string}</span><span className="text-ink-muted">{d as string}</span></span></Reveal>;
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* SHOP */}
      {products.length > 0 && (
        <section className="section bg-cream">
          <div className="container-page">
            <div className="flex flex-wrap items-end justify-between gap-4"><div><Reveal><p className="eyebrow">Shop</p></Reveal><h2 className="display mt-3 text-4xl sm:text-5xl"><RevealWords text="Wellness products" /></h2></div><Link href="/shop" className="link-underline inline-flex items-center gap-1.5 font-semibold text-brand">View the shop <ArrowRight size={16} aria-hidden /></Link></div>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{products.map((p, i) => <Reveal key={p.id} delay={i * 70}><ProductCard p={p} /></Reveal>)}</div>
          </div>
        </section>
      )}

      {/* WHY */}
      <section className="section">
        <div className="container-page grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Reveal><p className="eyebrow">Why Diet Aid</p></Reveal>
            <h2 className="display mt-3 text-4xl sm:text-5xl"><RevealWords text="Care you can rely on" /></h2>
            <div className="mt-10 space-y-7">
              {[[ShieldCheck, 'Verified professionals', 'Every nutritionist account is created by our administrators after their qualifications are verified.'], [Video, 'Consult your way', 'Secure in-app video, telephone, or in-person consultations at a location that suits you.'], [HeartPulse, 'Private by design', 'Your health records are access-controlled and only visible to you and your assigned nutritionist.']].map(([Icon, t, d], i) => {
                const I = Icon as typeof Apple;
                return <Reveal key={t as string} delay={i * 90} className="flex gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-gold-ink"><I size={22} aria-hidden /></span><div><h3 className="text-lg font-semibold">{t as string}</h3><p className="mt-1 text-ink-muted">{d as string}</p></div></Reveal>;
              })}
            </div>
          </div>
          <Reveal variant="right" className="min-w-0"><div className="grid grid-cols-2 gap-4">
            <Photo src={shelves} alt="Fresh vegetables on market shelves" className="group mt-10 aspect-[3/4] rounded-[3rem_1rem_3rem_1rem] shadow-card" sizes="(min-width: 1024px) 25vw, 45vw" />
            <Photo src={saladBar} alt="A healthy salad bar with colourful vegetables" className="group aspect-[3/4] rounded-[1rem_3rem_1rem_3rem] shadow-card" sizes="(min-width: 1024px) 25vw, 45vw" />
          </div></Reveal>
        </div>
      </section>

      {/* TESTIMONIALS: only shown when real ones exist */}
      {testimonials.length > 0 && (
        <section className="section bg-surface">
          <div className="container-page">
            <Reveal><p className="eyebrow">Testimonials</p></Reveal>
            <h2 className="display mt-3 text-4xl sm:text-5xl">What customers say</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">{testimonials.map((t, i) => <Reveal key={i} delay={i * 90}><figure className="h-full rounded-3xl bg-white p-7 shadow-card ring-1 ring-line"><blockquote className="display text-xl leading-snug">“{t.quote}”</blockquote><figcaption className="mt-5 text-sm font-semibold text-brand">{t.name}</figcaption></figure></Reveal>)}</div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="section bg-surface">
        <div className="container-page max-w-3xl">
          <Reveal><p className="eyebrow">FAQ</p></Reveal>
          <h2 className="display mt-3 text-4xl sm:text-5xl"><RevealWords text="Frequently asked questions" /></h2>
          <Reveal delay={100} className="mt-8"><Accordion items={faqs} /></Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="relative isolate overflow-hidden bg-brand-deep py-20 text-center text-white">
        <div aria-hidden className="absolute inset-0 -z-10 opacity-25"><Photo src={citrus} alt="" sizes="100vw" className="h-full w-full" zoom={false} /></div>
        <div className="container-page"><Reveal><h2 className="display text-4xl text-white sm:text-5xl">Ready to start?</h2><p className="mx-auto mt-4 max-w-xl text-lg text-white/85">Find the right nutritionist and book your first consultation today.</p>
          <ButtonLink href="/nutritionists" variant="gold" size="lg" className="mt-8">Book a Consultation <ArrowRight size={18} aria-hidden /></ButtonLink></Reveal></div>
      </section>
    </>
  );
}

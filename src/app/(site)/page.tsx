import Link from 'next/link';
import { Apple, CalendarCheck, HeartPulse, Salad, ShieldCheck, Video, Users, ClipboardList } from 'lucide-react';
import { ButtonLink, Card, NotConfigured, Badge } from '@/components/ui';
import { NutritionistCard, ProductCard } from '@/components/site/Cards';
import { getCategories, getNutritionists, getProducts, getPublicSettings } from '@/lib/data/public';
import { isSupabaseConfigured } from '@/lib/env';
import { formatMoney } from '@/lib/format';

const SERVICES = [
  { icon: Users, title: 'Nutrition consultations', text: 'One-to-one sessions with a qualified nutritionist, online or in person.' },
  { icon: ClipboardList, title: 'Nutritional assessments', text: 'A structured review of your health, habits and goals before your first session.' },
  { icon: HeartPulse, title: 'Weight management', text: 'Practical, sustainable programmes built around your lifestyle.' },
  { icon: Salad, title: 'Personalised meal plans', text: 'Meal plans designed for your preferences, allergies and targets.' },
];
type Faq = { q: string; a: string };

export default async function Home() {
  const [categories, featured, products, s] = await Promise.all([getCategories(), getNutritionists({ limit: 3 }), getProducts({ limit: 4 }), getPublicSettings()]);
  const deposit = Number(s['booking.deposit_percent'] ?? 50);
  const hours = Number(s['booking.cancellation_window_hours'] ?? 24);
  const configuredFaqs = (Array.isArray(s['site.faqs']) ? s['site.faqs'] : []) as Faq[];
  const faqs: Faq[] = configuredFaqs.length ? configuredFaqs : [
    { q: 'How do I book a consultation?', a: 'Choose a nutritionist, pick a consultation type, date and time, complete a short assessment and pay the deposit to confirm.' },
    { q: 'How much do I pay to confirm my booking?', a: `A ${deposit}% deposit confirms your appointment. The remaining balance is paid before the consultation.` },
    { q: 'Can I cancel or reschedule?', a: `Yes — at least ${hours} hours before your appointment you can cancel or reschedule without an additional charge.` },
    { q: 'What consultation types are available?', a: 'Online video, telephone and physical consultations (at your preferred premises or an agreed meeting location). Availability depends on the nutritionist.' },
    { q: 'Can I consult from outside Uganda?', a: 'Yes. Online consultations are available to international customers.' },
  ];
  const testimonials = (Array.isArray(s['site.testimonials']) ? s['site.testimonials'] : []) as { quote: string; name: string }[];

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-soft via-white to-white">
        <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Your health. Our priority.</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">Eat well.<br /><span className="text-brand">Live better.</span></h1>
            <p className="mt-5 max-w-xl text-lg text-ink-muted">Professional nutrition guidance from qualified nutritionists — personalised consultations, meal plans and wellness products, in Uganda and online worldwide.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/nutritionists" size="lg">Book a Consultation</ButtonLink>
              <ButtonLink href="/shop" variant="secondary" size="lg">Explore Products</ButtonLink>
            </div>
          </div>
          <Card className="!p-0 overflow-hidden">
            <div className="bg-brand-deep p-6 text-white sm:p-8">
              <p className="text-sm font-semibold text-gold-bright">How it works</p>
              <ol className="mt-4 space-y-4">
                {[[CalendarCheck, 'Choose a nutritionist and a time that suits you'], [ClipboardList, 'Complete a short nutrition assessment'], [Video, 'Consult online, by phone or in person'], [Apple, 'Receive your approved report and meal plan']].map(([Icon, t], i) => {
                  const I = Icon as typeof Apple;
                  return <li key={i} className="flex items-start gap-3"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10"><I size={16} /></span><span className="text-sm text-white/90">{t as string}</span></li>;
                })}
              </ol>
            </div>
          </Card>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <p className="eyebrow">What we do</p>
          <h2 className="mt-2 text-3xl font-bold">Nutrition services built around you</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map(({ icon: Icon, title, text }) => (
              <Card key={title}><span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-soft text-brand"><Icon size={22} /></span><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-1.5 text-sm text-ink-muted">{text}</p></Card>
            ))}
          </div>
          <div className="mt-6"><Link href="/services" className="text-sm font-semibold text-brand hover:underline">View all services →</Link></div>
        </div>
      </section>

      <section className="section bg-surface">
        <div className="container-page">
          <p className="eyebrow">Our nutritionists</p>
          <h2 className="mt-2 text-3xl font-bold">Choose the level of care that fits</h2>
          {!isSupabaseConfigured && <div className="mt-6"><NotConfigured /></div>}
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {categories.map((c) => (
              <Card key={c.id} className={c.key === 'premium' ? 'ring-1 ring-gold/60' : ''}>
                <Badge tone={c.key === 'premium' ? 'gold' : c.key === 'classic' ? 'green' : 'gray'}>{c.name}</Badge>
                <p className="mt-3 text-2xl font-bold text-brand-deep">{formatMoney(c.consultation_fee, c.currency)}<span className="text-sm font-normal text-ink-muted"> / consultation</span></p>
                <p className="mt-2 text-sm text-ink-muted">{c.description}</p>
                <Link href={`/nutritionists?category=${c.key}`} className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">Browse {c.name} nutritionists →</Link>
              </Card>
            ))}
          </div>
          {featured.length > 0 && (
            <>
              <h3 className="mt-12 text-xl font-bold">Featured nutritionists</h3>
              <div className="mt-5 grid gap-5 md:grid-cols-3">{featured.map((n) => <NutritionistCard key={n.id} n={n} />)}</div>
            </>
          )}
        </div>
      </section>

      {products.length > 0 && (
        <section className="section">
          <div className="container-page">
            <div className="flex items-end justify-between"><div><p className="eyebrow">Shop</p><h2 className="mt-2 text-3xl font-bold">Wellness products</h2></div><Link href="/shop" className="text-sm font-semibold text-brand hover:underline">View shop →</Link></div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          </div>
        </section>
      )}

      <section className="section bg-surface">
        <div className="container-page">
          <p className="eyebrow">Why Diet Aid</p>
          <h2 className="mt-2 text-3xl font-bold">Care you can rely on</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[[ShieldCheck, 'Verified professionals', 'Every nutritionist account is created by our administrators after their qualifications are verified.'], [Video, 'Consult your way', 'Secure in-app video, telephone, or in-person consultations at a location that suits you.'], [HeartPulse, 'Private by design', 'Your health records are access-controlled and only visible to you and your assigned nutritionist.']].map(([Icon, t, d]) => {
              const I = Icon as typeof Apple;
              return <Card key={t as string}><span className="flex h-11 w-11 items-center justify-center rounded-lg bg-gold-soft text-[#7a5d12]"><I size={22} /></span><h3 className="mt-4 font-semibold">{t as string}</h3><p className="mt-1.5 text-sm text-ink-muted">{d as string}</p></Card>;
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <p className="eyebrow">Testimonials</p>
          <h2 className="mt-2 text-3xl font-bold">What customers say</h2>
          {testimonials.length ? (
            <div className="mt-8 grid gap-5 md:grid-cols-3">{testimonials.map((t, i) => <Card key={i}><p className="text-sm">“{t.quote}”</p><p className="mt-3 text-sm font-semibold">{t.name}</p></Card>)}</div>
          ) : (
            <p className="mt-6 rounded-xl2 border border-dashed border-line bg-surface/60 p-6 text-sm text-ink-muted">Customer stories will appear here once real, consented testimonials are added by the administrator (Admin → Site content).</p>
          )}
        </div>
      </section>

      <section className="section bg-surface">
        <div className="container-page max-w-3xl">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-2 text-3xl font-bold">Frequently asked questions</h2>
          <div className="mt-6 divide-y divide-line rounded-xl2 border border-line bg-white">
            {faqs.map((f) => (
              <details key={f.q} className="group p-5"><summary className="cursor-pointer list-none font-semibold marker:hidden">{f.q}<span className="float-right text-brand transition group-open:rotate-45">+</span></summary><p className="mt-2 text-sm text-ink-muted">{f.a}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-deep py-14 text-center text-white">
        <div className="container-page"><h2 className="text-3xl font-bold text-white">Ready to start?</h2><p className="mx-auto mt-2 max-w-xl text-white/80">Find the right nutritionist and book your first consultation today.</p>
          <ButtonLink href="/nutritionists" variant="gold" size="lg" className="mt-6">Book a Consultation</ButtonLink></div>
      </section>
    </>
  );
}

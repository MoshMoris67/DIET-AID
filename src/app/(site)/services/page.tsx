import type { Metadata } from 'next';
import { ButtonLink, Card } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Services' };
const SERVICES = [
  ['Professional nutrition consultations', 'Individual sessions with a qualified nutritionist to understand your needs and agree a plan.'],
  ['Nutritional assessments', 'A structured assessment of your measurements, habits, allergies, activity and goals.'],
  ['Weight management programmes', 'Structured support for healthy, sustainable weight management, including a package of four weekly consultations.'],
  ['Personalised meal planning', 'Meal plans created by your nutritionist from your assessment, which you can view, download or print.'],
  ['Wellness coaching', 'Ongoing guidance and accountability to build healthier everyday habits.'],
  ['Dietary consultations', 'Support for specific dietary requirements, for individuals, athletes and families.'],
  ['Follow-up consultations', 'Review your progress and adjust your plan with shorter follow-up sessions.'],
  ['Nutritional products', 'Selected wellness products available through our online shop.'],
];
export default async function Services() {
  let durations: { name: string; duration_minutes: number }[] = [];
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const { data } = await supabase.from('consultation_services').select('name,duration_minutes').eq('active', true).order('sort_order');
    durations = data ?? [];
  }
  return (
    <div className="section"><div className="container-page">
      <p className="eyebrow">Services</p><h1 className="mt-2 text-4xl font-bold">How we can help</h1>
      <p className="mt-3 max-w-2xl text-ink-muted">Consultations are delivered online by video, by telephone, or in person at your preferred premises or an agreed meeting location.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-2">{SERVICES.map(([t, d]) => <Card key={t}><h2 className="text-lg font-semibold">{t}</h2><p className="mt-1.5 text-sm text-ink-muted">{d}</p></Card>)}</div>
      {durations.length > 0 && <p className="mt-8 text-sm text-ink-muted">Session lengths: {durations.map((d) => `${d.name} — ${d.duration_minutes} minutes`).join(' · ')}.</p>}
      <div className="mt-10 flex flex-wrap gap-3"><ButtonLink href="/nutritionists" size="lg">Book a Consultation</ButtonLink><ButtonLink href="/shop" variant="secondary" size="lg">Visit the shop</ButtonLink></div>
    </div></div>
  );
}

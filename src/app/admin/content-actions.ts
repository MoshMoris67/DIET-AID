'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const err = (m: string) => `error=${encodeURIComponent(m)}`; const go = (q: string) => redirect(`/admin/content?${q}`);
async function load<T>(key: string, fallback: T): Promise<T> { const { data } = await (await createClient()).from('business_settings').select('value').eq('key', key).maybeSingle(); return (data?.value as T) ?? fallback; }
async function save(key: string, value: unknown): Promise<boolean> { const { data, error } = await (await createClient()).from('business_settings').update({ value: value as never }).eq('key', key).select('key'); revalidatePath('/', 'layout'); return !error && !!data?.length; }

const contact = z.object({ email: z.string().trim().email().max(120).or(z.literal('')), phone: z.string().trim().max(30), whatsapp: z.string().trim().max(30), address: z.string().trim().max(250), hours: z.string().trim().max(200) });
export async function saveContactAction(fd: FormData): Promise<void> {
  const p = contact.safeParse(Object.fromEntries(fd)); if (!p.success) go(err('Check the email address and field lengths.'));
  const v = Object.fromEntries(Object.entries(p.data!).map(([k, x]) => [k, x || null])); go((await save('site.contact', v)) ? 'saved=contact' : err('You do not have permission to edit site content.'));
}
export async function saveAboutAction(fd: FormData): Promise<void> {
  const p = z.object({ headline: z.string().trim().min(3).max(120), body: z.string().trim().max(5000) }).safeParse(Object.fromEntries(fd)); if (!p.success) go(err('Enter a headline.'));
  go((await save('site.about', { headline: p.data!.headline, body: p.data!.body || null })) ? 'saved=about' : err('You do not have permission to edit site content.'));
}
export async function addFaqAction(fd: FormData): Promise<void> {
  const p = z.object({ q: z.string().trim().min(3).max(200), a: z.string().trim().min(3).max(1500) }).safeParse(Object.fromEntries(fd)); if (!p.success) go(err('Enter a question and an answer.'));
  const list = await load<{ q: string; a: string }[]>('site.faqs', []); go((await save('site.faqs', [...list, p.data!])) ? 'saved=faq' : err('Not allowed.'));
}
export async function deleteFaqAction(fd: FormData): Promise<void> { const i = Number(fd.get('index')); const list = await load<unknown[]>('site.faqs', []); go((await save('site.faqs', list.filter((_, n) => n !== i))) ? 'saved=faq' : err('Not allowed.')); }
export async function addTestimonialAction(fd: FormData): Promise<void> {
  const p = z.object({ quote: z.string().trim().min(10).max(600), name: z.string().trim().min(2).max(80), consent: z.literal('on') }).safeParse(Object.fromEntries(fd));
  if (!p.success) go(err('Enter the quote and name, and confirm the customer consented to its publication.'));   // never publish unconsented or invented testimonials
  const list = await load<{ quote: string; name: string }[]>('site.testimonials', []); go((await save('site.testimonials', [...list, { quote: p.data!.quote, name: p.data!.name }])) ? 'saved=testimonial' : err('Not allowed.'));
}
export async function deleteTestimonialAction(fd: FormData): Promise<void> { const i = Number(fd.get('index')); const list = await load<unknown[]>('site.testimonials', []); go((await save('site.testimonials', list.filter((_, n) => n !== i))) ? 'saved=testimonial' : err('Not allowed.')); }

const loc = z.object({ name: z.string().trim().min(2).max(100), address: z.string().trim().min(3).max(250), directions: z.string().trim().max(300).optional(), contact_details: z.string().trim().max(200).optional(), instructions: z.string().trim().max(300).optional() });
export async function addLocationAction2(fd: FormData): Promise<void> {
  const p = loc.safeParse(Object.fromEntries(fd)); if (!p.success) redirect(`/admin/locations?${err('Enter a name and an address.')}`);
  const { error } = await (await createClient()).from('predefined_locations').insert({ ...p.data!, directions: p.data!.directions || null, contact_details: p.data!.contact_details || null, instructions: p.data!.instructions || null });
  revalidatePath('/admin/locations'); redirect(`/admin/locations?${error ? err('Could not add the location (permission?).') : 'saved=1'}`);
}
export async function toggleLocationAction(fd: FormData): Promise<void> {
  await (await createClient()).from('predefined_locations').update({ active: fd.get('active') === 'true' }).eq('id', z.string().uuid().parse(fd.get('id'))); revalidatePath('/admin/locations'); redirect('/admin/locations');
}

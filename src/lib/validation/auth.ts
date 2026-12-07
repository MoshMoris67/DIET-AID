import { z } from 'zod';

export const CONSENT_VERSION = '2026-01-draft';
export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone number, e.g. +256 700 000000'),
  date_of_birth: z.string().refine((v) => { const d = new Date(v); return !Number.isNaN(+d) && d < new Date() && d > new Date('1900-01-01'); }, 'Enter a valid date of birth'),
  gender: z.enum(['female', 'male', 'other', 'prefer_not_to_say'], { errorMap: () => ({ message: 'Select an option' }) }),
  location: z.string().trim().min(2, 'Enter your city or country').max(160),
  seeking_reason: z.string().trim().min(3, 'Tell us briefly why you are seeking nutrition services').max(1000),
  password: z.string().min(10, 'Use at least 10 characters').max(128),
  consent: z.literal('on', { errorMap: () => ({ message: 'You must accept the privacy notice to register' }) }),
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email'), password: z.string().min(1, 'Enter your password') });
export const emailSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email address') });
export const resetSchema = z.object({ password: z.string().min(10, 'Use at least 10 characters').max(128), confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export type FormState = { error?: string; success?: string; fieldErrors?: Record<string, string> } | undefined;
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? '_'); if (!out[k]) out[k] = i.message; }
  return out;
}
/** Only same-site relative paths may be used as post-login redirects (prevents open redirects). */
export function safeNext(next: string | null | undefined): string | null {
  return next && /^\/(?!\/)[A-Za-z0-9\-_/?=&.%]*$/.test(next) ? next : null;
}

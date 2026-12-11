'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, siteUrl } from '@/lib/env';
import { CONSENT_VERSION, emailSchema, fieldErrors, loginSchema, registerSchema, resetSchema, safeNext, type FormState } from '@/lib/validation/auth';
import { homePathFor, type RoleKey } from '@/lib/auth/session';
import { allow, clientIp } from '@/lib/rate-limit';

const NOT_READY: FormState = { error: 'The service is not connected yet. Please try again later.' };

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_READY;
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  if (!(await allow(`register:${await clientIp()}`, 6, 3600))) return { error: 'Too many sign-up attempts from your connection. Please try again later.' };
  const { password, consent: _c, ...meta } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email, password,
    options: { emailRedirectTo: `${siteUrl}/auth/callback`, data: { ...meta, consent_accepted: 'true', consent_version: CONSENT_VERSION } },
  });
  if (error) {
    const code = (error as { code?: string }).code ?? ''; const status = (error as { status?: number }).status;
    if (code === 'over_email_send_rate_limit' || status === 429) return { error: 'We are sending a lot of verification emails right now. Please wait a few minutes and try again.' };
    if (/not authorized/i.test(error.message)) return { error: 'We cannot send a verification email to that address yet. Please contact Diet Aid support.' };
    if (code === 'user_already_exists' || error.message.includes('already')) return { error: 'An account with this email already exists. Try signing in.' };
    return { error: 'We could not create your account. Please check your details and try again.' };
  }
  if (data.session) redirect('/account');
  return { success: 'Account created. Check your email for a verification link, then sign in.' };
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_READY;
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const ip = await clientIp();
  if (!(await allow(`login:${ip}:${parsed.data.email}`, 8, 600)) || !(await allow(`login-ip:${ip}`, 40, 600))) return { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: error?.message === 'Email not confirmed' ? 'Please verify your email first — check your inbox for the link.' : 'Incorrect email or password.' };
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from('user_profiles').select('status').eq('id', data.user.id).maybeSingle(),
    supabase.from('user_roles').select('role_key').eq('user_id', data.user.id),
  ]);
  if (!profile || profile.status !== 'active') { await supabase.auth.signOut(); return { error: 'This account is not active. Please contact Diet Aid support.' }; }
  const next = safeNext(String(fd.get('next') ?? ''));
  redirect(next ?? homePathFor((roles ?? []).map((r) => r.role_key as RoleKey)));
}

export async function logoutAction() {
  if (isSupabaseConfigured) { const supabase = await createClient(); await supabase.auth.signOut(); }
  redirect('/');
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_READY;
  const parsed = emailSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const ip = await clientIp();
  if (!(await allow(`forgot:${ip}`, 8, 3600)) || !(await allow(`forgot-email:${parsed.data.email}`, 3, 3600))) return { success: 'If an account exists for that email, a reset link is on its way.' };   // same answer: no enumeration, no spam
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` });
  // Same response whether or not the account exists (no account enumeration).
  return { success: 'If an account exists for that email, a reset link is on its way.' };
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_READY;
  const parsed = resetSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'This reset link has expired. Request a new one.' };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: 'Could not update your password. Please try again.' };
  await supabase.auth.signOut();
  redirect('/login?reset=1');
}
void headers;

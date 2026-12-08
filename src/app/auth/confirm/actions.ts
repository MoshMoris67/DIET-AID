'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { safeNext } from '@/lib/validation/auth';

const TYPES = ['recovery', 'email', 'signup', 'invite', 'magiclink', 'email_change'] as const;
type OtpType = (typeof TYPES)[number];

/** Completes an email link only when the person presses the button, so link scanners that merely "open" the URL cannot use up the one-time token. */
export async function confirmEmailLinkAction(fd: FormData): Promise<void> {
  const token = String(fd.get('token_hash') ?? ''); const type = String(fd.get('type') ?? '') as OtpType;
  if (!isSupabaseConfigured || !/^[A-Za-z0-9_-]{8,200}$/.test(token) || !TYPES.includes(type)) redirect('/login?error=link_invalid');
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: token });
  if (error) redirect('/login?error=link_invalid');
  redirect(safeNext(String(fd.get('next') ?? '')) ?? (type === 'recovery' ? '/reset-password' : '/account'));
}

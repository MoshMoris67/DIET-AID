import type { Metadata } from 'next';
import { LoginForm } from '@/components/site/AuthForms';
import { NotConfigured } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/env';
import { safeNext } from '@/lib/validation/auth';
export const metadata: Metadata = { title: 'Sign in' };
const NOTICES: Record<string, string> = { account_inactive: 'Your account is not active. Please contact Diet Aid support.', link_invalid: 'That link is invalid or has expired.' };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reset?: string }> }) {
  const sp = await searchParams;
  return (<><h1 className="text-3xl font-bold">Welcome back</h1><p className="mb-6 mt-1 text-sm text-ink-muted">Sign in to your account</p>
    {!isSupabaseConfigured && <div className="mb-4"><NotConfigured what="Authentication" /></div>}
    <LoginForm next={safeNext(sp.next) ?? undefined} notice={sp.reset ? 'Password updated. Please sign in.' : sp.error ? NOTICES[sp.error] : undefined} /></>);
}

import { Logo } from '@/components/site/Logo';
import { Button } from '@/components/ui';
import { safeNext } from '@/lib/validation/auth';
import { confirmEmailLinkAction } from './actions';
export const metadata = { title: 'Confirm', robots: { index: false } };
export const dynamic = 'force-dynamic';
const COPY: Record<string, [string, string, string]> = {
  recovery: ['Choose a new password', 'Press the button to continue and set your password. This link works once.', 'Continue'],
  email: ['Confirm your email', 'Press the button to verify your email address and finish creating your account.', 'Confirm my email'],
  signup: ['Confirm your email', 'Press the button to verify your email address and finish creating your account.', 'Confirm my email'],
  invite: ['Accept your invitation', 'Press the button to continue and set up your account.', 'Continue'],
  magiclink: ['Sign in', 'Press the button to sign in.', 'Sign in'],
  email_change: ['Confirm your new email', 'Press the button to confirm the change.', 'Confirm'],
};
export default async function Page({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string; next?: string }> }) {
  const sp = await searchParams; const [title, text, cta] = COPY[sp.type ?? ''] ?? COPY.recovery!;
  return (
    <main className="flex min-h-screen items-center justify-center px-4"><div className="w-full max-w-md rounded-xl2 border border-line bg-white p-8 text-center shadow-card"><div className="mb-6 flex justify-center"><Logo /></div>
      <h1 className="text-2xl font-bold">{title}</h1><p className="mt-2 text-sm text-ink-muted">{text}</p>
      <form action={confirmEmailLinkAction} className="mt-6"><input type="hidden" name="token_hash" value={sp.token_hash ?? ''} /><input type="hidden" name="type" value={sp.type ?? 'recovery'} /><input type="hidden" name="next" value={safeNext(sp.next) ?? ''} /><Button type="submit" size="lg" className="w-full">{cta}</Button></form>
      <p className="mt-4 text-xs text-ink-muted">If you did not request this, you can close this page.</p></div></main>
  );
}

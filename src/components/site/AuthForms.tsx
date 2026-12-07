'use client';
import { useActionState } from 'react';
import Link from 'next/link';
import { Alert, Button, Field } from '@/components/ui';
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction } from '@/app/(auth)/actions';
import type { FormState } from '@/lib/validation/auth';

function Messages({ state }: { state: FormState }) {
  return <>{state?.error && <Alert tone="error">{state.error}</Alert>}{state?.success && <Alert tone="success">{state.success}</Alert>}</>;
}
const fe = (s: FormState, k: string) => s?.fieldErrors?.[k];

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      {notice && <Alert tone="info">{notice}</Alert>}<Messages state={state} />
      <input type="hidden" name="next" value={next ?? ''} />
      <Field label="Email" htmlFor="email" error={fe(state, 'email')}><input id="email" name="email" type="email" autoComplete="email" className="input" required /></Field>
      <Field label="Password" htmlFor="password" error={fe(state, 'password')}><input id="password" name="password" type="password" autoComplete="current-password" className="input" required /></Field>
      <div className="flex justify-end"><Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">Forgot password?</Link></div>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</Button>
      <p className="text-center text-sm text-ink-muted">New to Diet Aid? <Link href="/register" className="font-semibold text-brand hover:underline">Create an account</Link></p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Messages state={state} />
      <Field label="Full name" htmlFor="full_name" error={fe(state, 'full_name')}><input id="full_name" name="full_name" autoComplete="name" className="input" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="email" error={fe(state, 'email')}><input id="email" name="email" type="email" autoComplete="email" className="input" required /></Field>
        <Field label="Phone number" htmlFor="phone" error={fe(state, 'phone')}><input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+256 700 000000" className="input" required /></Field>
        <Field label="Date of birth" htmlFor="date_of_birth" error={fe(state, 'date_of_birth')}><input id="date_of_birth" name="date_of_birth" type="date" autoComplete="bday" className="input" required /></Field>
        <Field label="Gender" htmlFor="gender" error={fe(state, 'gender')}>
          <select id="gender" name="gender" className="input" defaultValue="" required><option value="" disabled>Select…</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></Field>
      </div>
      <Field label="Location" htmlFor="location" error={fe(state, 'location')} hint="City and country"><input id="location" name="location" autoComplete="address-level2" className="input" required /></Field>
      <Field label="Why are you seeking nutrition services?" htmlFor="seeking_reason" error={fe(state, 'seeking_reason')}><textarea id="seeking_reason" name="seeking_reason" rows={3} className="input" required /></Field>
      <Field label="Password" htmlFor="password" error={fe(state, 'password')} hint="At least 10 characters"><input id="password" name="password" type="password" autoComplete="new-password" className="input" required /></Field>
      <div>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="consent" className="mt-1 h-4 w-4 rounded border-line text-brand" />
          <span>I have read the <Link href="/privacy" target="_blank" className="font-semibold text-brand underline">privacy notice</Link> and consent to Diet Aid collecting and processing my personal and health information to provide nutrition services.</span></label>
        {fe(state, 'consent') && <p role="alert" className="mt-1 text-xs font-medium text-danger">{fe(state, 'consent')}</p>}
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</Button>
      <p className="text-center text-sm text-ink-muted">Already registered? <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate><Messages state={state} />
      <Field label="Email" htmlFor="email" error={fe(state, 'email')}><input id="email" name="email" type="email" autoComplete="email" className="input" required /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</Button>
      <p className="text-center text-sm"><Link href="/login" className="font-semibold text-brand hover:underline">Back to sign in</Link></p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="space-y-4" noValidate><Messages state={state} />
      <Field label="New password" htmlFor="password" error={fe(state, 'password')} hint="At least 10 characters"><input id="password" name="password" type="password" autoComplete="new-password" className="input" required /></Field>
      <Field label="Confirm password" htmlFor="confirm" error={fe(state, 'confirm')}><input id="confirm" name="confirm" type="password" autoComplete="new-password" className="input" required /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? 'Saving…' : 'Update password'}</Button>
    </form>
  );
}

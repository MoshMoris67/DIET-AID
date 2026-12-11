'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { updateProfileAction } from '@/app/profile-actions';

type P = { full_name: string; phone: string | null; date_of_birth: string | null; gender: string | null; location: string | null; email: string };
export function ProfileForm({ profile }: { profile: P }) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  const fe = (k: string) => state?.fieldErrors?.[k];
  return (
    <form action={action} className="max-w-xl space-y-4" noValidate>
      {state?.error && <Alert tone="error">{state.error}</Alert>}{state?.success && <Alert tone="success">{state.success}</Alert>}
      <Field label="Email" htmlFor="email" hint="Contact support to change your email"><input id="email" className="input" value={profile.email} disabled readOnly /></Field>
      <Field label="Full name" htmlFor="full_name" error={fe('full_name')}><input id="full_name" name="full_name" defaultValue={profile.full_name} className="input" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="phone" error={fe('phone')}><input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ''} className="input" /></Field>
        <Field label="Date of birth" htmlFor="date_of_birth" error={fe('date_of_birth')}><input id="date_of_birth" name="date_of_birth" type="date" defaultValue={profile.date_of_birth ?? ''} className="input" /></Field>
        <Field label="Gender" htmlFor="gender"><select id="gender" name="gender" defaultValue={profile.gender ?? ''} className="input"><option value="">—</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></Field>
        <Field label="Location" htmlFor="location" error={fe('location')}><input id="location" name="location" defaultValue={profile.location ?? ''} className="input" /></Field>
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</Button>
    </form>
  );
}

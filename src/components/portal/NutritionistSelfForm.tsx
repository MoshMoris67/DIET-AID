'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { updateMyProfileAction } from '@/app/nutritionist/actions';
const MODES = [['online_video', 'Online video'], ['telephone', 'Telephone'], ['physical', 'Physical']] as const;
export function NutritionistSelfForm({ bio, modes }: { bio: string; modes: string[] }) {
  const [state, action, pending] = useActionState(updateMyProfileAction, undefined);
  return (
    <form action={action} className="max-w-xl space-y-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}{state?.success && <Alert tone="success">{state.success}</Alert>}
      <Field label="Professional biography" htmlFor="bio"><textarea id="bio" name="bio" rows={6} defaultValue={bio} className="input" /></Field>
      <fieldset><legend className="label">Consultation types I offer</legend>
        <div className="flex flex-wrap gap-4">{MODES.map(([v, l]) => <label key={v} className="flex items-center gap-2 text-sm"><input type="checkbox" name="modes" value={v} defaultChecked={modes.includes(v)} className="h-4 w-4 rounded border-line text-brand" />{l}</label>)}</div>
        {state?.fieldErrors?.modes && <p role="alert" className="mt-1 text-xs font-medium text-danger">{state.fieldErrors.modes}</p>}</fieldset>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</Button>
    </form>
  );
}

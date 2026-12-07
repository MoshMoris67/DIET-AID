'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { createNutritionistAction, updateCategoryAction } from '@/app/admin/actions';

export function NewNutritionistForm({ categories }: { categories: { id: string; name: string; consultation_fee: number }[] }) {
  const [state, action, pending] = useActionState(createNutritionistAction, undefined);
  const fe = (k: string) => state?.fieldErrors?.[k];
  return (
    <form action={action} className="max-w-2xl space-y-4" noValidate>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="full_name" error={fe('full_name')}><input id="full_name" name="full_name" className="input" required /></Field>
        <Field label="Email" htmlFor="email" error={fe('email')} hint="An invitation to set a password is sent here"><input id="email" name="email" type="email" className="input" required /></Field>
        <Field label="Phone" htmlFor="phone" error={fe('phone')}><input id="phone" name="phone" type="tel" className="input" /></Field>
        <Field label="Category" htmlFor="category_id" error={fe('category_id')} hint="Exactly one category"><select id="category_id" name="category_id" className="input" defaultValue="" required><option value="" disabled>Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Years of experience" htmlFor="years_experience" error={fe('years_experience')}><input id="years_experience" name="years_experience" type="number" min={0} max={70} className="input" required /></Field>
        <Field label="Specialisations" htmlFor="specializations" hint="Comma-separated, e.g. weight management, sports nutrition"><input id="specializations" name="specializations" className="input" /></Field>
      </div>
      <Field label="Qualifications" htmlFor="qualifications" error={fe('qualifications')}><textarea id="qualifications" name="qualifications" rows={2} className="input" required /></Field>
      <Field label="Professional biography" htmlFor="bio"><textarea id="bio" name="bio" rows={4} className="input" /></Field>
      <Field label="Photograph" htmlFor="photo" error={fe('photo')} hint="JPG, PNG or WebP, up to 3 MB"><input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="input" /></Field>
      <fieldset><legend className="label">Consultation types offered</legend>
        <div className="flex flex-wrap gap-4">{[['online_video', 'Online video'], ['telephone', 'Telephone'], ['physical', 'Physical']].map(([v, l]) => <label key={v} className="flex items-center gap-2 text-sm"><input type="checkbox" name="modes" value={v} defaultChecked={v === 'online_video'} className="h-4 w-4 rounded border-line text-brand" />{l}</label>)}</div>
        {fe('modes') && <p role="alert" className="mt-1 text-xs font-medium text-danger">{fe('modes')}</p>}</fieldset>
      <div><label className="flex items-start gap-3 text-sm"><input type="checkbox" name="verified" className="mt-1 h-4 w-4 rounded border-line text-brand" />I have verified this person&apos;s professional qualifications.</label>
        {fe('verified') && <p role="alert" className="mt-1 text-xs font-medium text-danger">{fe('verified')}</p>}</div>
      <Button type="submit" disabled={pending}>{pending ? 'Creating…' : 'Create nutritionist account'}</Button>
    </form>
  );
}

export function CategoryForm({ c }: { c: { id: string; key: string; name: string; description: string | null; consultation_fee: number; currency: string } }) {
  const [state, action, pending] = useActionState(updateCategoryAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={c.id} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}{state?.success && <Alert tone="success">{state.success}</Alert>}
      <Field label="Name" htmlFor={`n-${c.id}`} error={state?.fieldErrors?.name}><input id={`n-${c.id}`} name="name" defaultValue={c.name} className="input" required /></Field>
      <Field label={`Consultation fee (${c.currency})`} htmlFor={`f-${c.id}`} error={state?.fieldErrors?.fee}><input id={`f-${c.id}`} name="fee" type="number" min={0} step={1000} defaultValue={c.consultation_fee} className="input" required /></Field>
      <Field label="Description" htmlFor={`d-${c.id}`}><textarea id={`d-${c.id}`} name="description" rows={3} defaultValue={c.description ?? ''} className="input" /></Field>
      <Button type="submit" size="sm" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}

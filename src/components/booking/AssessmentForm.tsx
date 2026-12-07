'use client';
import { useActionState } from 'react';
import { Alert, Button, Field } from '@/components/ui';
import { saveAssessmentAction } from '@/app/account/assessment/actions';

export function AssessmentForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(saveAssessmentAction, undefined);
  const fe = (k: string) => state?.fieldErrors?.[k];
  return (
    <form action={action} className="max-w-2xl space-y-4" noValidate>
      {state?.error && <Alert tone="error">{state.error}</Alert>}<input type="hidden" name="next" value={next ?? ''} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Current weight (kg)" htmlFor="weight_kg" error={fe('weight_kg')}><input id="weight_kg" name="weight_kg" type="number" step="0.1" className="input" required /></Field>
        <Field label="Height (cm)" htmlFor="height_cm" error={fe('height_cm')}><input id="height_cm" name="height_cm" type="number" step="0.1" className="input" required /></Field>
        <Field label="Activity level" htmlFor="activity_level" error={fe('activity_level')}><select id="activity_level" name="activity_level" defaultValue="" className="input" required><option value="" disabled>Select…</option><option value="sedentary">Sedentary</option><option value="light">Lightly active</option><option value="moderate">Moderately active</option><option value="active">Active</option><option value="very_active">Very active</option></select></Field>
      </div>
      <Field label="Health goals" htmlFor="health_goals" error={fe('health_goals')}><textarea id="health_goals" name="health_goals" rows={2} className="input" required /></Field>
      <Field label="Dietary preferences" htmlFor="dietary_preferences" hint="Comma-separated, e.g. vegetarian, halal"><input id="dietary_preferences" name="dietary_preferences" className="input" /></Field>
      <Field label="Allergies" htmlFor="allergies"><input id="allergies" name="allergies" className="input" /></Field>
      <Field label="Dietary habits" htmlFor="dietary_habits"><textarea id="dietary_habits" name="dietary_habits" rows={2} className="input" /></Field>
      <Field label="Relevant medical history" htmlFor="medical_history" hint="Only shared with you and your assigned nutritionist"><textarea id="medical_history" name="medical_history" rows={2} className="input" /></Field>
      <Field label="Lifestyle" htmlFor="lifestyle"><textarea id="lifestyle" name="lifestyle" rows={2} className="input" /></Field>
      <Field label="Additional notes" htmlFor="notes"><textarea id="notes" name="notes" rows={2} className="input" /></Field>
      <Field label="Lab results or documents (optional)" htmlFor="document" error={fe('document')} hint="PDF, JPG or PNG, up to 10 MB. Stored privately."><input id="document" name="document" type="file" accept="application/pdf,image/jpeg,image/png" className="input" /></Field>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save assessment'}</Button>
    </form>
  );
}

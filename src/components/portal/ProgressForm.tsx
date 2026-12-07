import { Button, Field } from '@/components/ui';
import { addProgressAction } from '@/app/nutritionist/clinical-actions';
export function ProgressForm({ customerId, returnTo, withObservation = false }: { customerId: string; returnTo: string; withObservation?: boolean }) {
  const today = new Date().toISOString().slice(0, 10);
  return (<form action={addProgressAction} className="grid gap-3 sm:grid-cols-3">
    <input type="hidden" name="customer_id" value={customerId} /><input type="hidden" name="return_to" value={returnTo} />
    <Field label="Date" htmlFor="recorded_on"><input id="recorded_on" name="recorded_on" type="date" defaultValue={today} max={today} className="input" /></Field>
    <Field label="Weight (kg)" htmlFor="weight_kg"><input id="weight_kg" name="weight_kg" type="number" step="0.1" className="input" /></Field>
    <Field label="Height (cm)" htmlFor="height_cm"><input id="height_cm" name="height_cm" type="number" step="0.1" className="input" /></Field>
    <Field label="Waist (cm)" htmlFor="waist_cm"><input id="waist_cm" name="waist_cm" type="number" step="0.1" className="input" /></Field>
    <Field label="Hip (cm)" htmlFor="hip_cm"><input id="hip_cm" name="hip_cm" type="number" step="0.1" className="input" /></Field>
    <Field label="Chest (cm)" htmlFor="chest_cm"><input id="chest_cm" name="chest_cm" type="number" step="0.1" className="input" /></Field>
    <div className="sm:col-span-3"><Field label="Goal (optional)" htmlFor="goal"><input id="goal" name="goal" className="input" /></Field></div>
    {withObservation && <div className="sm:col-span-3"><Field label="Observation" htmlFor="observation"><input id="observation" name="observation" className="input" /></Field></div>}
    <div className="sm:col-span-3"><Button type="submit">Save measurement</Button></div></form>);
}

import { Alert } from '@/components/ui';
const OK: Record<string, string> = { notes: 'Notes saved.', draft: 'Report draft saved.', submitted: 'Report submitted for administrator review.', completed: 'Consultation marked as completed.', no_show: 'Marked as no-show.', progress: 'Measurement saved.', created: 'Meal plan created. Add meals below.', plan: 'Plan details saved.', item: 'Meal added.', 'status-active': 'Plan published — the customer can now see it.', 'status-draft': 'Plan moved back to draft.', 'status-completed': 'Plan marked as completed.', 'status-archived': 'Plan archived.' };
export function Banner({ saved, error }: { saved?: string; error?: string }) {
  if (error) return <div className="mb-4"><Alert tone="error">{error}</Alert></div>;
  if (saved && OK[saved]) return <div className="mb-4"><Alert tone="success">{OK[saved]}</Alert></div>;
  return null;
}

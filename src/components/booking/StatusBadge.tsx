import { Badge } from '@/components/ui';
const MAP: Record<string, ['green' | 'gold' | 'gray' | 'red' | 'amber', string]> = {
  pending_payment: ['amber', 'Pending payment'], confirmed: ['green', 'Confirmed'], balance_due: ['gold', 'Balance due'], completed: ['gray', 'Completed'],
  cancelled: ['red', 'Cancelled'], rescheduled: ['gray', 'Rescheduled'], no_show: ['red', 'No-show'],
  pending: ['amber', 'Pending'], successful: ['green', 'Successful'], failed: ['red', 'Failed'], refunded: ['gray', 'Refunded'], partially_refunded: ['gray', 'Partially refunded'],
  requested: ['amber', 'Requested'], approved: ['gold', 'Approved'], processed: ['green', 'Processed'], rejected: ['red', 'Rejected'],
};
export function StatusBadge({ status }: { status: string }) { const [tone, label] = MAP[status] ?? ['gray', status]; return <Badge tone={tone}>{label}</Badge>; }

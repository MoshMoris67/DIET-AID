import { Badge } from '@/components/ui';
const MAP: Record<string, ['green' | 'gold' | 'gray' | 'red' | 'amber', string]> = { pending: ['amber', 'Awaiting payment'], confirmed: ['green', 'Confirmed'], processing: ['gold', 'Processing'], dispatched: ['gold', 'Dispatched'], delivered: ['green', 'Delivered'], cancelled: ['red', 'Cancelled'], refunded: ['gray', 'Refunded'] };
export function OrderStatus({ status }: { status: string }) { const [tone, label] = MAP[status] ?? ['gray', status]; return <Badge tone={tone}>{label}</Badge>; }

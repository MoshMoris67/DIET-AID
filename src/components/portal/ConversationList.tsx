import Link from 'next/link';
import { Badge, Card, EmptyState } from '@/components/ui';
import type { ConvRow } from '@/lib/messaging';
import { formatDateTime } from '@/lib/format';
export function ConversationList({ rows, base }: { rows: ConvRow[]; base: string }) {
  if (!rows.length) return <EmptyState title="No conversations yet">Conversations can be started once a booking is confirmed.</EmptyState>;
  return <div className="space-y-2">{rows.map((c) => (
    <Link key={c.id} href={`${base}/${c.id}`} className="block"><Card className="flex items-center justify-between gap-3 !p-4 transition hover:shadow-lift"><div className="min-w-0"><p className="font-semibold">{c.otherName}</p><p className="truncate text-sm text-ink-muted">{c.last ?? 'No messages yet'}</p></div>
      <div className="flex shrink-0 flex-col items-end gap-1">{c.lastAt && <span className="text-xs text-ink-muted">{formatDateTime(c.lastAt)}</span>}{c.unread > 0 && <Badge tone="gold">{c.unread} new</Badge>}</div></Card></Link>))}</div>;
}

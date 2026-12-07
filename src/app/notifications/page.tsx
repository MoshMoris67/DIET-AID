import Link from 'next/link';
import { Badge, Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { getSessionUser, homePathFor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { formatDateTime } from '@/lib/format';
import { markAllReadAction, openNotificationAction } from '../messaging-actions';
export const metadata = { title: 'Notifications' };
export default async function Page() {
  const user = await getSessionUser(); if (!user) redirect('/login?next=/notifications');
  const supabase = await createClient(); const { data } = await supabase.from('notifications').select('id,kind,title,body,link,read_at,created_at').order('created_at', { ascending: false }).limit(100);
  return (<div className="mx-auto max-w-3xl px-4 py-8 sm:px-6"><PageHeader title="Notifications" actions={<div className="flex items-center gap-3"><form action={markAllReadAction}><Button type="submit" variant="secondary" size="sm">Mark all read</Button></form><Link href={homePathFor(user.roles)} className="text-sm font-semibold text-brand hover:underline">Dashboard</Link></div>} />
    {data?.length ? <div className="space-y-2">{data.map((n) => (
      <form key={n.id} action={openNotificationAction}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="link" value={n.link ?? ''} />
        <button className="block w-full text-left"><Card className={`flex items-start justify-between gap-3 !p-4 transition hover:shadow-lift ${n.read_at ? '' : 'border-brand/40 bg-brand-soft/40'}`}><div><p className="font-semibold">{n.title}</p>{n.body && <p className="text-sm text-ink-muted">{n.body}</p>}<p className="mt-1 text-xs text-ink-muted">{formatDateTime(n.created_at)}</p></div>{!n.read_at && <Badge tone="gold">New</Badge>}</Card></button></form>))}</div>
      : <EmptyState title="You're all caught up">Booking, payment, message and order updates will appear here.</EmptyState>}</div>);
}

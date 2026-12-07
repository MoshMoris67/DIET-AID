'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export async function startConversationAction(fd: FormData): Promise<void> {
  const other = z.string().uuid().parse(fd.get('other')); const base = z.enum(['/account/messages', '/nutritionist/messages']).parse(fd.get('base'));
  const { data, error } = await (await createClient()).rpc('get_or_create_conversation', { p_other: other });
  if (error || !data) redirect(`${base}?error=${encodeURIComponent('You can message your nutritionist once a booking is confirmed.')}`);
  redirect(`${base}/${data}`);
}
export async function openNotificationAction(fd: FormData): Promise<void> {
  const id = z.string().uuid().parse(fd.get('id')); const link = String(fd.get('link') ?? '');
  await (await createClient()).from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
  redirect(/^\/[A-Za-z0-9/_?=&.-]*$/.test(link) && !link.startsWith('//') ? link : '/notifications');
}
export async function markAllReadAction(): Promise<void> { await (await createClient()).rpc('mark_all_notifications_read'); redirect('/notifications'); }

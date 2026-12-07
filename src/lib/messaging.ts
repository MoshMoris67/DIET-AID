import 'server-only';
import { createClient } from '@/lib/supabase/server';

export type ConvRow = { id: string; otherName: string; otherUserId: string; last: string | null; lastAt: string | null; unread: number };
/** Conversations for the signed-in customer or nutritionist, with unread counts. RLS limits everything to participants. */
export async function listConversations(me: string, role: 'customer' | 'nutritionist'): Promise<ConvRow[]> {
  const supabase = await createClient();
  const { data: convs } = await supabase.from('conversations').select('id,customer_id,nutritionist_id,last_message_at').order('last_message_at', { ascending: false, nullsFirst: false });
  if (!convs?.length) return [];
  const ids = convs.map((c) => c.id);
  const [{ data: unread }, { data: latest }, { data: nuts }, { data: custs }] = await Promise.all([
    supabase.from('messages').select('conversation_id').in('conversation_id', ids).is('read_at', null).neq('sender_id', me),
    supabase.from('messages').select('conversation_id,body,created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(200),
    role === 'customer' ? supabase.from('public_nutritionists').select('id,user_id,full_name').in('id', convs.map((c) => c.nutritionist_id)) : Promise.resolve({ data: [] as { id: string; user_id: string; full_name: string }[] }),
    role === 'nutritionist' ? supabase.from('user_profiles').select('id,full_name').in('id', convs.map((c) => c.customer_id)) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  const un = new Map<string, number>(); (unread ?? []).forEach((m) => un.set(m.conversation_id, (un.get(m.conversation_id) ?? 0) + 1));
  const last = new Map<string, { body: string; created_at: string }>(); (latest ?? []).forEach((m) => { if (!last.has(m.conversation_id)) last.set(m.conversation_id, m); });
  return convs.map((c) => {
    const n = role === 'customer' ? nuts?.find((x) => x.id === c.nutritionist_id) : null; const u = role === 'nutritionist' ? custs?.find((x) => x.id === c.customer_id) : null;
    return { id: c.id, otherName: (n?.full_name ?? u?.full_name ?? 'Conversation'), otherUserId: n?.user_id ?? c.customer_id, last: last.get(c.id)?.body ?? null, lastAt: last.get(c.id)?.created_at ?? null, unread: un.get(c.id) ?? 0 };
  });
}
export async function unreadNotificationCount(): Promise<number> {
  const supabase = await createClient(); const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null); return count ?? 0;
}

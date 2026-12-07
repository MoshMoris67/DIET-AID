import { notFound } from 'next/navigation';
import { ButtonLink, PageHeader } from '@/components/ui';
import { ChatThread, type Msg } from '@/components/portal/ChatThread';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
export const metadata = { title: 'Conversation' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const user = await requireRole(['nutritionist'], '/nutritionist/messages/' + id); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound(); const supabase = await createClient();
  const { data: c } = await supabase.from('conversations').select('id,customer_id,nutritionist_id').eq('id', id).maybeSingle(); if (!c) notFound();
  let other = 'Conversation';
  if (('nutritionist' as string) === 'customer') { const { data } = await supabase.from('public_nutritionists').select('full_name').eq('id', c.nutritionist_id).maybeSingle(); other = data?.full_name ?? other; } else { const { data } = await supabase.from('user_profiles').select('full_name').eq('id', c.customer_id).maybeSingle(); other = data?.full_name ?? other; }
  const { data: msgs } = await supabase.from('messages').select('id,sender_id,body,created_at,read_at').eq('conversation_id', id).order('created_at', { ascending: false }).limit(200);
  return (<><PageHeader title="Messages" actions={<ButtonLink href="/nutritionist/messages" variant="ghost" size="sm">← All conversations</ButtonLink>} /><ChatThread conversationId={id} me={user.id} otherName={other} initial={((msgs ?? []) as Msg[]).reverse()} /></>);
}

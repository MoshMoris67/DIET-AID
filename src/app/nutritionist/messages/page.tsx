import { Alert, Button, Card, PageHeader } from '@/components/ui';
import { ConversationList } from '@/components/portal/ConversationList';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { listConversations } from '@/lib/messaging';
import { startConversationAction } from '@/app/messaging-actions';
export const metadata = { title: 'Messages' };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireRole(['nutritionist'], '/nutritionist/messages'); const sp = await searchParams; const rows = await listConversations(user.id, 'nutritionist'); const supabase = await createClient();
  const have = new Set(rows.map((r) => r.otherUserId)); let options: { id: string; name: string }[] = [];
  if (('nutritionist' as string) === 'customer') { const { data: asg } = await supabase.from('customer_assignments').select('nutritionist_id').eq('active', true); const ids = (asg ?? []).map((a) => a.nutritionist_id); if (ids.length) { const { data } = await supabase.from('public_nutritionists').select('user_id,full_name').in('id', ids); options = (data ?? []).filter((n) => !have.has(n.user_id)).map((n) => ({ id: n.user_id, name: n.full_name })); } }
  else { const { data: asg } = await supabase.from('customer_assignments').select('customer_id').eq('active', true); const ids = (asg ?? []).map((a) => a.customer_id).filter((i) => !have.has(i)); if (ids.length) { const { data } = await supabase.from('user_profiles').select('id,full_name').in('id', ids); options = (data ?? []).map((p) => ({ id: p.id, name: p.full_name })); } }
  return (<><PageHeader title="Messages" description="Private one-to-one messages. Only you and the other person can read them." />{sp.error && <div className="mb-4"><Alert tone="error">{sp.error}</Alert></div>}
    <ConversationList rows={rows} base="/nutritionist/messages" />
    {options.length > 0 && <Card className="mt-6"><h2 className="font-semibold">Start a conversation</h2><div className="mt-3 flex flex-wrap gap-2">{options.map((o) => <form key={o.id} action={startConversationAction}><input type="hidden" name="other" value={o.id} /><input type="hidden" name="base" value="/nutritionist/messages" /><Button type="submit" variant="secondary" size="sm">{o.name}</Button></form>)}</div></Card>}</>);
}

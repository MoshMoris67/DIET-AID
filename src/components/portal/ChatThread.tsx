'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createBrowserSupabase } from '@/lib/supabase/browser';
import { Alert, Button } from '@/components/ui';

export type Msg = { id: string; sender_id: string; body: string; created_at: string; read_at: string | null };
const fmt = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Kampala' }).format(new Date(iso));

export function ChatThread({ conversationId, me, otherName, initial }: { conversationId: string; me: string; otherName: string; initial: Msg[] }) {
  const sb = useRef(createBrowserSupabase()).current;
  const [msgs, setMsgs] = useState<Msg[]>(initial); const [text, setText] = useState(''); const [err, setErr] = useState(''); const [sending, setSending] = useState(false); const [live, setLive] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const add = useCallback((m: Msg) => setMsgs((cur) => (cur.some((x) => x.id === m.id) ? cur.map((x) => (x.id === m.id ? m : x)) : [...cur, m].sort((a, b) => a.created_at.localeCompare(b.created_at)))), []);
  const markRead = useCallback(() => { sb.rpc('mark_conversation_read', { p_conversation: conversationId }).then(() => undefined, () => undefined); }, [sb, conversationId]);   // builders are lazy: must be awaited/then'd to send

  useEffect(() => { markRead(); }, [markRead]);
  useEffect(() => {
    const ch = sb.channel(`conv:${conversationId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (p) => { const m = p.new as Msg; add(m); if (m.sender_id !== me) markRead(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, (p) => add(p.new as Msg))
      .subscribe((s) => setLive(s === 'SUBSCRIBED'));
    // fallback so messages still arrive if the realtime socket is blocked
    const poll = setInterval(async () => { const { data } = await sb.from('messages').select('id,sender_id,body,created_at,read_at').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(50); data?.forEach((m) => { add(m as Msg); }); if (data?.some((m) => m.sender_id !== me && !m.read_at)) markRead(); }, 20000);
    return () => { clearInterval(poll); void sb.removeChannel(ch); };
  }, [sb, conversationId, me, add, markRead]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault(); const body = text.trim(); if (!body || sending) return; setSending(true); setErr('');
    const { data, error } = await sb.from('messages').insert({ conversation_id: conversationId, sender_id: me, body }).select('id,sender_id,body,created_at,read_at').single();
    setSending(false);
    if (error || !data) { setErr(error?.message.includes('rate_limited') ? 'You are sending messages too quickly. Please wait a moment.' : 'Message not sent. Please try again.'); return; }
    add(data as Msg); setText('');
  }
  return (
    <div className="flex h-[70vh] min-h-[420px] flex-col rounded-xl2 border border-line bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><p className="font-semibold">{otherName}</p><span className={`text-xs ${live ? 'text-brand' : 'text-ink-muted'}`}>{live ? '● Live' : '○ Connecting…'}</span></div>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Messages">
        {!msgs.length && <p className="py-10 text-center text-sm text-ink-muted">No messages yet. Say hello 👋</p>}
        {msgs.map((m) => { const mine = m.sender_id === me; return (
          <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm bg-surface text-ink'}`}>
            <p className="whitespace-pre-wrap break-words">{m.body}</p><p className={`mt-1 text-[10px] ${mine ? 'text-white/70' : 'text-ink-muted'}`}>{fmt(m.created_at)}{mine && (m.read_at ? ' · Seen' : ' · Sent')}</p></div></div>); })}
        <div ref={end} /></div>
      {err && <div className="px-4"><Alert tone="error">{err}</Alert></div>}
      <form onSubmit={send} className="flex gap-2 border-t border-line p-3"><label htmlFor="msg" className="sr-only">Message</label><input id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="Write a message…" className="input" autoComplete="off" /><Button type="submit" disabled={sending || !text.trim()}>Send</Button></form>
    </div>
  );
}

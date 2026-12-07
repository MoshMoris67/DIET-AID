'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { createBrowserSupabase } from '@/lib/supabase/browser';

export function NotificationBell({ userId, initial }: { userId: string; initial: number }) {
  const sb = useRef(createBrowserSupabase()).current; const [n, setN] = useState(initial);
  useEffect(() => {
    const refresh = async () => { const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null); setN(count ?? 0); };
    const ch = sb.channel(`notif:${userId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => { void refresh(); }).subscribe();
    const poll = setInterval(refresh, 60000);
    return () => { clearInterval(poll); void sb.removeChannel(ch); };
  }, [sb, userId]);
  return <Link href="/notifications" aria-label={`Notifications, ${n} unread`} className="relative inline-flex rounded-lg p-2 text-ink hover:bg-brand-soft"><Bell size={20} />{n > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-ink">{n > 99 ? '99+' : n}</span>}</Link>;
}

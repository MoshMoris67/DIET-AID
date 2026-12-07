'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card } from '@/components/ui';

type Phase = 'idle' | 'joining' | 'joined' | 'left' | 'error';
const REASONS: Record<string, string> = { not_configured: 'Video calling is not configured yet. Please contact Diet Aid support.', provider_error: 'The video service is temporarily unavailable. Please try again in a moment.', too_early: 'The room has not opened yet.', closed: 'This consultation window has closed.', balance_unpaid: 'Please pay the remaining balance to join.', rate_limited: 'Too many attempts. Wait a minute and try again.', not_authorised: 'You are not allowed to join this consultation.' };

export function VideoRoom({ appointmentId }: { appointmentId: string }) {
  const box = useRef<HTMLDivElement>(null); const frame = useRef<{ leave: () => Promise<void>; destroy: () => Promise<void> | void } | null>(null);
  const [phase, setPhase] = useState<Phase>('idle'); const [msg, setMsg] = useState<string>(''); const [net, setNet] = useState<'good' | 'interrupted'>('good'); const [people, setPeople] = useState(0);
  const [devices, setDevices] = useState<{ cam: 'unknown' | 'ok' | 'blocked'; mic: 'unknown' | 'ok' | 'blocked' }>({ cam: 'unknown', mic: 'unknown' });

  const testDevices = useCallback(async () => {
    const probe = async (kind: 'video' | 'audio') => { try { const s = await navigator.mediaDevices.getUserMedia({ [kind]: true }); s.getTracks().forEach((t) => t.stop()); return 'ok' as const; } catch { return 'blocked' as const; } };
    if (!navigator.mediaDevices?.getUserMedia) { setDevices({ cam: 'blocked', mic: 'blocked' }); return; }
    setDevices({ cam: await probe('video'), mic: await probe('audio') });
  }, []);

  const join = useCallback(async () => {
    setPhase('joining'); setMsg('');
    try {
      const res = await fetch('/api/video/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appointment_id: appointmentId }) });
      const j = await res.json();
      if (!res.ok) { setPhase('error'); setMsg(REASONS[j.reason] ?? 'Could not join the room.'); return; }
      const Daily = (await import('@daily-co/daily-js')).default;
      if (frame.current) await frame.current.destroy();
      const f = Daily.createFrame(box.current!, { showLeaveButton: true, iframeStyle: { width: '100%', height: '100%', border: '0', borderRadius: '12px' } });
      frame.current = f as never;
      f.on('joined-meeting', () => { setPhase('joined'); setPeople(1); })
        .on('participant-joined', () => setPeople(Object.keys(f.participants()).length))
        .on('participant-left', () => setPeople(Object.keys(f.participants()).length))
        .on('left-meeting', () => { setPhase('left'); setPeople(0); })
        .on('network-connection', (e: { event?: string } | undefined) => setNet(e?.event === 'interrupted' ? 'interrupted' : 'good'))
        .on('camera-error', () => setMsg('Camera or microphone is blocked. Allow access in your browser settings, then rejoin.'))
        .on('error', () => { setPhase('error'); setMsg('The call ended unexpectedly. You can rejoin.'); });
      await f.join({ url: j.url, token: j.token });
    } catch { setPhase('error'); setMsg('Could not connect. Check your internet connection and try again.'); }
  }, [appointmentId]);

  const leave = useCallback(async () => { try { await frame.current?.leave(); } finally { await frame.current?.destroy(); frame.current = null; setPhase('left'); setPeople(0); } }, []);
  useEffect(() => () => { void frame.current?.destroy(); }, []);

  const dev = (s: string) => (s === 'ok' ? <Badge tone="green">Ready</Badge> : s === 'blocked' ? <Badge tone="red">Blocked</Badge> : <Badge>Not tested</Badge>);
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 !p-4">
        <div className="flex flex-wrap items-center gap-3 text-sm"><span>Camera {dev(devices.cam)}</span><span>Microphone {dev(devices.mic)}</span>
          <span>Connection <Badge tone={phase === 'joined' ? (net === 'good' ? 'green' : 'amber') : phase === 'joining' ? 'amber' : 'gray'}>{phase === 'joined' ? (net === 'good' ? `Connected · ${people} in room` : 'Connection interrupted') : phase === 'joining' ? 'Connecting…' : phase === 'left' ? 'Left the call' : 'Not connected'}</Badge></span></div>
        <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={testDevices} type="button">Test camera &amp; mic</Button>
          {phase !== 'joined' && phase !== 'joining' && <Button size="sm" onClick={join} type="button">{phase === 'left' || phase === 'error' ? 'Rejoin' : 'Join consultation'}</Button>}
          {(phase === 'joined' || phase === 'joining') && <Button size="sm" variant="danger" onClick={leave} type="button">Leave</Button>}</div></Card>
      {msg && <Alert tone="error">{msg}</Alert>}
      {net === 'interrupted' && phase === 'joined' && <Alert tone="warning">Your connection was interrupted. We are trying to reconnect.</Alert>}
      <div ref={box} className={`overflow-hidden rounded-xl2 bg-ink ${phase === 'joined' || phase === 'joining' ? 'h-[70vh] min-h-[420px]' : 'hidden'}`} aria-label="Video call" />
      {phase === 'idle' && <p className="text-sm text-ink-muted">Allow camera and microphone access when your browser asks. Consultations are not recorded.</p>}
    </div>
  );
}

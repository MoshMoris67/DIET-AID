'use client';
import { useEffect, useRef, useState } from 'react';

/** Counts up once when scrolled into view. Use ONLY for real, database-backed numbers. */
export function Counter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null); const [n, setN] = useState(to);
  useEffect(() => {
    const el = ref.current; if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0; setN(0);
    const io = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) return; io.disconnect(); const t0 = performance.now(); const tick = (t: number) => { const p = Math.min((t - t0) / 1100, 1); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }, { threshold: 0.4 });
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref} aria-label={`${to}${suffix}`}>{n}{suffix}</span>;
}

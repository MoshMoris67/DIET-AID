'use client';
import { useEffect, useRef, type ReactNode } from 'react';

/** Moves its content a little slower/faster than the scroll. Off for reduced-motion and small screens; only runs while visible. */
export function Parallax({ children, speed = 0.12, className }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, visible = false;
    const update = () => { raf = 0; const r = el.getBoundingClientRect(); const off = (r.top + r.height / 2 - window.innerHeight / 2) * -speed; el.style.transform = window.innerWidth < 768 ? '' : `translate3d(0, ${off.toFixed(1)}px, 0)`; };
    const onScroll = () => { if (visible && !raf) raf = requestAnimationFrame(update); };
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) update(); }, { rootMargin: '120px' }); io.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll);
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [speed]);
  return <div ref={ref} className={className} style={{ willChange: 'transform' }}>{children}</div>;
}

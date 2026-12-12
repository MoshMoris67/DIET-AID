'use client';
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';

type Variant = 'up' | 'fade' | 'scale' | 'left' | 'right';
/**
 * Scroll-triggered entrance. Server HTML is fully visible (no-JS and SEO safe); after hydration, elements BELOW the fold are
 * hidden and then revealed as they scroll into view. Elements already on screen are left alone, so nothing flashes.
 * Honours prefers-reduced-motion by never hiding anything.
 */
export function Reveal({ children, variant = 'up', delay = 0, as: Tag = 'div', className, style }: { children: ReactNode; variant?: Variant; delay?: number; as?: ElementType; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<'ssr' | 'pending' | 'in'>('ssr');
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { setState('in'); return; }
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.95 && r.bottom > 0) { setState('in'); return; }
    setState('pending');
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setState('in'); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <Tag ref={ref} data-reveal={variant} data-state={state} className={className} style={{ ...style, ['--d' as string]: `${delay}ms` }}>{children}</Tag>;
}

/** Splits a heading into words that rise in one after another. Plain text stays intact for screen readers. */
export function RevealWords({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const words = text.split(' ');
  return <span className={className}>{words.map((w, i) => <span key={i}><Reveal as="span" variant="up" delay={delay + i * 60} className="inline-block">{w}</Reveal>{i < words.length - 1 ? ' ' : ''}</span>)}</span>;
}

'use client';
import { useId, useState } from 'react';

/** Smooth height-animated accordion (one open at a time). */
export function Accordion({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0); const base = useId();
  return (
    <div className="divide-y divide-line overflow-hidden rounded-xl2 border border-line bg-white shadow-card">
      {items.map((f, i) => { const on = open === i; return (
        <div key={f.q}>
          <h3><button type="button" id={`${base}-b${i}`} aria-expanded={on} aria-controls={`${base}-p${i}`} onClick={() => setOpen(on ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left text-base font-semibold transition-colors hover:bg-cream sm:px-6">
            {f.q}<span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-brand transition-all duration-300 ${on ? 'rotate-45 bg-brand text-white' : ''}`}>+</span></button></h3>
          <div id={`${base}-p${i}`} role="region" aria-labelledby={`${base}-b${i}`} className={`grid transition-[grid-template-rows] duration-300 ease-out ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}><div className="overflow-hidden"><p className="px-5 pb-5 text-ink-muted sm:px-6">{f.a}</p></div></div>
        </div>); })}
    </div>
  );
}

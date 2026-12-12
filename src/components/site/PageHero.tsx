import type { StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { Photo } from './Photo';
import { Reveal, RevealWords } from '@/components/motion/Reveal';

/** Editorial page header used on every public inner page: eyebrow, display title, intro and an optional organic photo. */
export function PageHero({ eyebrow, title, children, image, alt = '', tone = 'cream' }: { eyebrow: string; title: string; children?: ReactNode; image?: StaticImageData; alt?: string; tone?: 'cream' | 'green' }) {
  const dark = tone === 'green';
  return (
    <section className={`relative isolate overflow-hidden ${dark ? 'bg-brand-deep text-white' : 'bg-cream'}`}>
      <div className={`container-page grid items-center gap-8 py-12 sm:py-16 ${image ? 'lg:grid-cols-[1.2fr_1fr]' : ''}`}>
        <div className="animate-fade-up">
          <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${dark ? 'text-gold-bright' : 'text-brand'}`}>{eyebrow}</p>
          <h1 className={`display mt-3 max-w-2xl text-4xl leading-[1.05] sm:text-6xl ${dark ? 'text-white' : ''}`}><RevealWords text={title} /></h1>
          {children && <div className={`mt-5 max-w-xl text-lg leading-relaxed ${dark ? 'text-white/85' : 'text-ink-muted'}`}>{children}</div>}
        </div>
        {image && <Reveal variant="scale" className="hidden lg:block"><Photo src={image} alt={alt} priority sizes="40vw" className="group aspect-[5/4] rounded-[5rem_1.5rem_5rem_1.5rem] shadow-lift" /></Reveal>}
      </div>
    </section>
  );
}

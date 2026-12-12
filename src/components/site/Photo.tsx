import Image, { type StaticImageData } from 'next/image';
import clsx from 'clsx';

/** Consistent responsive photo: fixed box (no layout shift), blur-up placeholder, lazy by default, gentle zoom when an ancestor has class "group". */
export function Photo({ src, alt, className, imgClassName, sizes = '(min-width: 1024px) 50vw, 100vw', priority = false, position = 'center', zoom = true }:
  { src: StaticImageData; alt: string; className?: string; imgClassName?: string; sizes?: string; priority?: boolean; position?: string; zoom?: boolean }) {
  return (
    <div className={clsx('relative overflow-hidden bg-sand', className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} placeholder="blur" quality={80} style={{ objectPosition: position }}
        className={clsx('object-cover', zoom && 'transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]', imgClassName)} />
    </div>
  );
}

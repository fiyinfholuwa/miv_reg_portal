import type { CSSProperties } from 'react';

/**
 * Where the people are in each of the site's own photos (object-position), so a
 * frame of any shape crops the background and never a head. Collages are shown
 * whole, because any crop would cut someone.
 */
const focus: Record<string, string> = {
  choir: '60% 30%',
  'couple-early': '50% 0%',
  'crowd-point': '10% 30%',
  'crowd-stage': '22% 40%',
  'mission-community': '50% 45%',
  'mission-teaching': '50% 30%',
  'nations-abuja': '54% 25%',
  'praise-women': '50% 25%',
  'pray-over': '75% 25%',
  'preach-conference': '45% 22%',
  'preach-lights': '45% 25%',
  'stella-prays': '0% 0%',
  'teach-raise': '85% 20%',
  'visit-airforce': '50% 25%',
  'worship-crowd': '60% 0%',
  'worship-hands': '50% 15%',
};
const framing = (name: string): CSSProperties => (name.startsWith('collage-') ? { objectFit: 'contain' } : { objectPosition: focus[name] ?? '50% 20%' });

/**
 * Responsive sources and framing for the site's own photos, which are saved at
 * several widths. Uploaded images load as given and are framed from near the top.
 *
 *   /images/photos/hd/<name>-1600.webp   also at 800 (and 2560 for the largest)
 *   /images/merch/<name>.jpg             also as webp at 700 and 1400
 */
export function photoSet(src: string | null | undefined, sizes: string): { srcSet?: string; sizes?: string; style?: CSSProperties } {
  const photo = src?.match(/^(\/images\/photos\/hd\/(.+))-(1600|2560)\.webp$/);
  if (photo) return { srcSet: [800, 1600, ...(photo[3] === '2560' ? [2560] : [])].map((width) => `${photo[1]}-${width}.webp ${width}w`).join(', '), sizes, style: framing(photo[2]) };
  const merch = src?.match(/^(\/images\/merch\/.+)\.jpg$/);
  if (merch) return { srcSet: [700, 1400].map((width) => `${merch[1]}-${width}.webp ${width}w`).join(', '), sizes };
  return { style: { objectPosition: '50% 20%' } };
}

/** The backdrop strips are too narrow for a face, so they show raised hands, stage light and flags instead. */
export const backdropFocus = (image: string) => ({ objectPosition: image.includes('worship-hands') || image.includes('nations-abuja') ? '100% 0%' : image.includes('preach-lights') ? '70% 0%' : '50% 20%' });

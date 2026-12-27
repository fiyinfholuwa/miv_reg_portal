/**
 * Responsive sources for the site's own photos, which are saved at several
 * widths. Uploaded images and anything else return {}, so they load as given.
 *
 *   /images/photos/hd/<name>-1600.webp   also at 800 (and 2560 for the film photo)
 *   /images/merch/<name>.jpg             also as webp at 700 and 1400
 */
export function photoSet(src: string | null | undefined, sizes: string): { srcSet?: string; sizes?: string } {
  const photo = src?.match(/^(\/images\/photos\/hd\/.+)-(1600|2560)\.webp$/);
  if (photo) return { srcSet: [800, 1600, ...(photo[2] === '2560' ? [2560] : [])].map((width) => `${photo[1]}-${width}.webp ${width}w`).join(', '), sizes };
  const merch = src?.match(/^(\/images\/merch\/.+)\.jpg$/);
  if (merch) return { srcSet: [700, 1400].map((width) => `${merch[1]}-${width}.webp ${width}w`).join(', '), sizes };
  return {};
}

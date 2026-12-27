'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { HubEvent } from './hub-data';
import { backdropFocus, photoSet } from '../../lib/photos';
import { MOTION_OK, RollingNumber, gsap, useGSAP } from './motion';

/** Also read by the inline script in app/page.tsx, which hides the intro before first paint. */
const SEEN_KEY = 'miv-intro-seen';

const columns = [
  { bg: '#c8322a', tag: 'bg-[#c8322a] text-white' },
  { bg: '#1769b0', tag: 'bg-[#1769b0] text-white' },
  { bg: '#dceaf5', tag: 'bg-[#dceaf5] text-[#06142b]' },
];

// Where each gathering's name sits, and the curve that carries it to the seal (viewBox 1000 x 1000).
const routes = [
  { place: 'left-[4%] top-[14%]', path: 'M40 170 Q300 200 500 480', color: '#e5483b' },
  { place: 'right-[4%] top-[12%] text-right', path: 'M960 150 Q720 180 500 480', color: '#5fa8e6' },
  { place: 'left-[4%] top-[47%]', path: 'M40 500 Q250 380 500 480', color: '#dceaf5' },
  { place: 'right-[4%] top-[45%] text-right', path: 'M960 480 Q760 600 500 480', color: '#e5483b' },
  { place: 'left-[4%] bottom-[15%]', path: 'M40 830 Q260 800 500 480', color: '#5fa8e6' },
  { place: 'right-[4%] bottom-[22%] text-right', path: 'M960 760 Q700 820 500 480', color: '#dceaf5' },
];

/** Shares the tagline's words between the three columns. */
function inThree(text: string) {
  // Plain hyphens, so a long word can break inside a narrow column.
  const words = text.replace(/\u2011/g, '-').split(/\s+/).filter(Boolean);
  const size = Math.max(1, Math.ceil(words.length / 3));
  return [words.slice(0, size), words.slice(size, size * 2), words.slice(size * 2)].map((part) => part.join(' '));
}

/**
 * Opening sequence, shown once per browser session. `run` changes to replay it.
 * `onReveal` fires as the panels lift (or at once when there is nothing to
 * play), so the hero can begin its own entrance underneath.
 */
export default function HubIntro({ run, title, photos, events, next, onReveal }: { run: number; title: string; photos: string[]; events: HubEvent[]; next?: HubEvent; onReveal: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const skip = useRef<() => void>(() => undefined);
  const [days, setDays] = useState<number | null>(null);

  useEffect(() => {
    if (next?.starts_at) setDays(Math.max(0, Math.floor((Date.parse(next.starts_at) - Date.now()) / 86_400_000)));
  }, [next?.starts_at]);

  useGSAP((_, contextSafe) => {
    const overlay = root.current;
    if (!overlay || !contextSafe) return;
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch { /* storage blocked: play it */ }
    if (!window.matchMedia(MOTION_OK).matches || (run === 0 && (seen || window.location.hash))) {
      gsap.set(overlay, { display: 'none' });
      onReveal();
      return;
    }

    const page = document.documentElement;
    page.style.overflow = 'hidden';
    gsap.set(overlay, { display: 'block', animation: 'none', opacity: 1, visibility: 'visible' });
    gsap.set('[data-scene-layer]:not([data-seal-scene])', { visibility: 'visible' });
    overlay.querySelector<HTMLButtonElement>('[data-skip]')?.focus({ preventScroll: true });

    const finish = () => {
      page.style.overflow = '';
      try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* it will simply play again */ }
      gsap.set(overlay, { display: 'none' });
    };
    const lift = () => gsap.timeline({ onComplete: finish })
      .to('[data-scene-layer], [data-chrome]', { opacity: 0, duration: 0.35, ease: 'power2.out' }, 0)
      .to('[data-panel-strip]', { yPercent: -112, duration: 1.15, stagger: 0.11, ease: 'glide' }, 0.12)
      .call(onReveal, undefined, 0);

    const hasDays = Boolean(overlay.querySelector('[data-days]'));
    const end = hasDays ? 9.8 : 8;
    // Strokes do not scale with the stretched drawing, so dashes are measured in screen pixels.
    const screenLength = (path: SVGPathElement) => {
      const total = path.getTotalLength();
      let length = 0;
      let last = path.getPointAtLength(0);
      for (let step = 1; step <= 24; step += 1) {
        const point = path.getPointAtLength((total * step) / 24);
        length += Math.hypot(((point.x - last.x) * overlay.clientWidth) / 1000, ((point.y - last.y) * overlay.clientHeight) / 1000);
        last = point;
      }
      return Math.ceil(length) + 4;
    };
    gsap.utils.toArray<SVGPathElement>('[data-route]').forEach((path) => { const length = screenLength(path); gsap.set(path, { strokeDasharray: length, strokeDashoffset: length }); });

    const tl = gsap.timeline({ defaults: { ease: 'settle' } });
    const cols = gsap.utils.toArray<HTMLElement>('[data-col]');
    // 1. Colour columns rise, then each opens in turn on its part of the tagline.
    tl.fromTo('[data-bar]', { scaleX: 0 }, { scaleX: 1, duration: end, ease: 'none' }, 0)
      .from(cols, { yPercent: 115, duration: 1.1, stagger: 0.12, ease: 'glide' }, 0.1)
      .from('[data-col-photo]', { opacity: 0, scale: 1.35, duration: 1.4, stagger: 0.12 }, 0.75);
    cols.forEach((col, index) => {
      const at = 1.35 + index * 0.62;
      tl.to(cols, { flexGrow: (i: number) => (i === index ? 2.5 : 1), duration: 0.85, ease: 'glide' }, at)
        .from(col.querySelector('[data-tag]'), { yPercent: 130, opacity: 0, rotation: 6, duration: 0.8 }, at + 0.25);
    });
    // 2. The name.
    tl.to(cols, { flexGrow: 1, duration: 0.8, ease: 'glide' }, 3.3)
      .to('[data-veil]', { opacity: 1, duration: 0.6 }, 3.35)
      .from('[data-title-line]', { yPercent: 115, duration: 1.1, stagger: 0.1 }, 3.4)
      .to('[data-title-line]', { yPercent: -115, duration: 0.6, stagger: 0.06, ease: 'power3.in' }, 4.6)
      .to(cols, { yPercent: -120, duration: 0.9, stagger: 0.08, ease: 'glide' }, 4.75)
      .to('[data-veil]', { opacity: 0, duration: 0.3 }, 5.2)
      // 3. The seal lands alone, then every gathering's line runs to it. Hidden until now.
      .set('[data-seal-scene]', { visibility: 'visible' }, 5.1)
      .to('[data-route]', { strokeDashoffset: 0, duration: 1, stagger: 0.05, ease: 'power2.inOut' }, 5.75)
      .from('[data-place]', { opacity: 0, y: 14, duration: 0.7, stagger: 0.05 }, 5.6)
      .from('[data-seal]', { scale: 0, rotation: -50, duration: 1 }, 5.1)
      .fromTo('[data-pulse]', { scale: 0.4, opacity: 0.9 }, { scale: 2.6, opacity: 0, duration: 1.3, stagger: 0.2, ease: 'power2.out', immediateRender: false }, 6.55)
      .to('[data-place], [data-route]', { opacity: 0, duration: 0.35, ease: 'power1.in' }, 7.3)
      .to('[data-seal]', { scale: 13, duration: 0.8, ease: 'power3.in' }, 7.2)
      .to('[data-seal]', { opacity: 0, duration: 0.22, ease: 'none' }, 7.72);
    // 4. Days to the next gathering. Built when it is reached, so it uses the live date.
    if (hasDays) tl
      .to('[data-days]', { opacity: 1, duration: 0.25 }, 7.9)
      .call(contextSafe(() => {
        gsap.from('[data-days] [data-reel]', { y: (_index: number, reel: HTMLElement) => -(reel.offsetHeight - reel.offsetHeight / reel.childElementCount), duration: 1.3, stagger: 0.1, ease: 'settle' });
        gsap.from('[data-days-label] > *', { x: 40, opacity: 0, duration: 0.9, stagger: 0.1, delay: 0.25, ease: 'settle' });
      }), undefined, 7.9);
    // 5. Panels lift onto the hero.
    tl.call(contextSafe(() => { skip.current = () => undefined; lift(); }), undefined, end);

    skip.current = contextSafe(() => { skip.current = () => undefined; tl.kill(); lift(); });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') skip.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); page.style.overflow = ''; };
  }, { scope: root, dependencies: [run], revertOnUpdate: true });

  const parts = inThree(title);
  return (
    <div ref={root} data-intro className="miv-intro fixed inset-0 z-[80] overflow-hidden text-white">
      <div aria-hidden="true" className="absolute inset-0 flex">{columns.map((column) => <span key={column.bg} data-panel-strip className="-mr-px h-[112%] flex-1 bg-[#050b18] [clip-path:polygon(0_0,100%_0,100%_90%,0_100%)]" />)}</div>

      <div aria-hidden="true" data-scene-layer className="absolute inset-0 flex gap-1.5 lg:gap-2.5">
        {columns.map((column, index) => (
          <div key={column.bg} data-col className="relative h-full min-w-0 flex-1 overflow-hidden" style={{ backgroundColor: column.bg, clipPath: index === 0 ? 'polygon(0 7%, 100% 0, 100% 100%, 0 100%)' : index === 2 ? 'polygon(0 0, 100% 7%, 100% 100%, 0 100%)' : undefined }}>
            {photos.length > 0 && <img data-col-photo src={photos[index % photos.length]} {...photoSet(photos[index % photos.length], '(min-width: 1024px) 80vw, 180vw')} alt="" style={{ ...photoSet(photos[index % photos.length], '').style, '--strip': backdropFocus(photos[index % photos.length]).objectPosition } as CSSProperties} className="max-sm:![object-position:var(--strip)] absolute left-1/2 top-0 h-full w-[max(100%,60vw)] max-w-none -translate-x-1/2 object-cover mix-blend-multiply contrast-125 grayscale" />}
            {parts[index] && <span data-tag className={`absolute bottom-[14%] left-[7%] -skew-x-6 px-3 py-1.5 font-display text-[4.2vw] uppercase leading-tight lg:px-4 lg:text-[min(2.8vw,46px)] ${column.tag}`}>{parts[index]}</span>}
          </div>
        ))}
        <div data-veil className="absolute inset-0 grid place-items-center bg-[#050b18]/75 opacity-0">
          <p className="m-0 text-center font-display uppercase">
            <span className="block overflow-hidden"><span data-title-line className="block text-[7vw] leading-[1.25] lg:text-[4.4vw]">The Men of</span></span>
            <span className="block overflow-hidden"><span data-title-line className="block text-[15vw] leading-[1.15] text-[#dceaf5] lg:text-[11vw]">Issachar Vision</span></span>
          </p>
        </div>
      </div>

      <div aria-hidden="true" data-scene-layer data-seal-scene className="absolute inset-0">
        <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {routes.map((route) => <path key={route.path} data-route d={route.path} fill="none" stroke={route.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />)}
        </svg>
        {routes.map((route, index) => events[index] && <span key={route.path} data-place className={`absolute max-w-[34vw] font-display text-lg uppercase leading-tight lg:text-3xl ${route.place}`}>{events[index].short_name}</span>)}
        <div className="absolute left-1/2 top-[48%] h-32 w-32 -translate-x-1/2 -translate-y-1/2 lg:h-44 lg:w-44">
          <span data-pulse className="absolute inset-0 rounded-full border-2 border-[#e5483b] opacity-0" />
          <span data-pulse className="absolute inset-0 rounded-full border-2 border-[#5fa8e6] opacity-0" />
          <img data-seal src="/images/miv-logo.png" alt="" className="relative h-full w-full" />
        </div>
      </div>

      {next && (
        <div aria-hidden="true" data-scene-layer className="absolute inset-0 grid place-items-center px-5">
          <div data-days className="flex flex-col items-center gap-3 opacity-0 lg:flex-row lg:gap-10">
            <span className="flex font-display text-[46vw] leading-[1.2] text-[#e5483b] lg:text-[min(26vw,46svh)]">{days !== null && <RollingNumber key={days} value={String(days)} />}</span>
            <span data-days-label className="flex flex-col text-center lg:text-left">
              <span className="font-display text-[11vw] uppercase leading-[1.15] lg:text-[5vw]">{days === 1 ? 'day' : 'days'} to {next.short_name}</span>
              <span className="mt-2 text-lg text-[#b9cbe0] lg:text-2xl">{next.date_label}</span>
            </span>
          </div>
        </div>
      )}

      <div data-chrome>
        <span data-bar aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[5px] origin-left bg-[linear-gradient(90deg,#c8322a_33.3%,#1769b0_33.3%_66.6%,#dceaf5_66.6%)]" />
        <button type="button" data-skip onClick={() => skip.current()} className="absolute bottom-8 right-5 -skew-x-6 border-2 border-white/70 bg-[#050b18]/70 px-5 py-3 text-[15px] font-bold text-white transition-colors hover:bg-white hover:text-[#050b18] lg:bottom-10 lg:right-10">Skip intro</button>
      </div>
    </div>
  );
}

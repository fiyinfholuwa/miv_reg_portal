'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { HubNav } from './HubChrome';
import HubIntro from './HubIntro';
import { openRegistration, useCountdown, type HubEvent } from './hub-data';
import { MOTION_OK, ScrollTrigger, gsap, useGSAP } from './motion';
import { backdropFocus, photoSet } from '../../lib/photos';
import type { SiteContent } from '../../lib/site-content';

const cutout = '/images/photos/hd/hosts-cutout-1600.webp';
const nameClass = 'block font-display text-[11.6vw] uppercase leading-[1.1] sm:text-[8.4vw] lg:text-[min(6.6vw,10.4svh)]';
const nameWords = ['International', 'Ministers’ &', 'Leadership', 'Conference'];
// Each slanted photo keeps one brand tint, echoing the intro's three columns.
const tints = ['bg-[#a3211b]', 'bg-[#0f5596]', 'bg-[#5d7f9f]'];

/** Solid letters with a faint shade; the second copy of each word carries a soft light that passes over. */
function HeroName() {
  return (
    <span data-name aria-hidden="true" className={nameClass}>
      {nameWords.map((word, index) => (
        <span key={word} className="miv-shine-word block" data-tone={index < nameWords.length - 1 ? 'light' : 'red'}>
          <span className="relative block overflow-hidden whitespace-nowrap">
            {[...word].map((letter, position) => <span key={position} data-letter className="miv-shine-face inline-block whitespace-pre">{letter}</span>)}
            <span className="miv-shine-band absolute left-0 top-0" style={{ animationDelay: `${3 + index * 0.16}s` }}>{word}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

export default function HubHero({ registerSlug, next, content, scenes, events }: { registerSlug: string; next?: HubEvent; content: SiteContent['hero']; scenes: string[]; events: HubEvent[] }) {
  const root = useRef<HTMLElement>(null);
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState(0);
  const reveal = useCallback(() => setEntrance((count) => count + 1), []);
  const photos = [...scenes, content.image].filter(Boolean).slice(0, 3);

  const replay = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setRun((count) => count + 1);
  };

  // Entrance: plays each time the intro hands over.
  useGSAP(() => {
    if (!entrance || !window.matchMedia(MOTION_OK).matches) return;
    gsap.set('[data-stage]', { visibility: 'visible' });
    const tl = gsap.timeline({ defaults: { ease: 'settle' } });
    tl.from('[data-slice]', { yPercent: (index: number) => (index % 2 ? -110 : 110), duration: 1.35, stagger: 0.08, ease: 'glide' }, 0)
      .from('[data-slice-photo]', { scale: 1.9, duration: 2.4, stagger: 0.1 }, 0.3)
      .from('[data-couple-intro]', { yPercent: 16, opacity: 0, duration: 1.8 }, 0.75)
      .from('[data-copy] > *', { y: 34, opacity: 0, duration: 1.3, stagger: 0.09 }, 1);
    gsap.utils.toArray<HTMLElement>('[data-name]').forEach((name) => tl.from(name.querySelectorAll('[data-letter]'), { yPercent: 112, duration: 1.4, stagger: 0.045 }, 0.6));
  }, { scope: root, dependencies: [entrance], revertOnUpdate: true });

  // Scroll, pointer and ambient motion.
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add({ motion: MOTION_OK, pointer: '(hover: hover) and (pointer: fine)' }, (context) => {
      const { motion, pointer } = context.conditions as Record<string, boolean>;
      const section = root.current;
      if (!motion || !section) return;

      const leave = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.utils.toArray<HTMLElement>('[data-slice-scroll]').forEach((slice, index) => leave.to(slice, { yPercent: index % 2 ? 14 : -14 }, 0));
      leave.to('[data-couple-scroll]', { yPercent: 8 }, 0).to('[data-name-scroll]', { yPercent: -22 }, 0);


      // The bar slips away going down and returns on the way up, or on keyboard focus.
      const nav = document.querySelector<HTMLElement>('[data-hub-nav]');
      const slide = nav && gsap.quickTo(nav, 'yPercent', { duration: 0.8, ease: 'power3.out' });
      const showNav = () => slide?.(0);
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => slide?.(self.direction === 1 && self.scroll() > window.innerHeight * 0.6 && !nav?.contains(document.activeElement) ? -160 : 0),
      });
      nav?.addEventListener('focusin', showNav);

      let stopPointer: (() => void) | undefined;
      if (pointer) {
        const couple = gsap.quickTo('[data-couple-pointer]', 'x', { duration: 1.6, ease: 'power3.out' });
        const drift = gsap.quickTo('[data-slices]', 'x', { duration: 1.6, ease: 'power3.out' });
        const slices = gsap.utils.toArray<HTMLElement>('[data-slice-scroll]');
        let active = -1;
        const widen = (index: number) => {
          if (index === active) return;
          active = index;
          slices.forEach((slice, position) => gsap.to(slice, { flexGrow: position === index ? 1.7 : 1, duration: 1.2, ease: 'settle', overwrite: 'auto' }));
        };
        const move = (event: PointerEvent) => {
          const across = event.clientX / window.innerWidth;
          couple((across - 0.5) * 34);
          drift((across - 0.5) * -44);
          // The slice under the pointer opens; over the text they rest evenly.
          widen(across < 0.45 ? -1 : Math.min(slices.length - 1, Math.floor(((across - 0.45) / 0.55) * slices.length)));
        };
        const rest = () => widen(-1);
        section.addEventListener('pointermove', move);
        section.addEventListener('pointerleave', rest);
        stopPointer = () => { section.removeEventListener('pointermove', move); section.removeEventListener('pointerleave', rest); };
      }
      return () => { stopPointer?.(); nav?.removeEventListener('focusin', showNav); };
    });
  }, { scope: root, dependencies: [photos.length], revertOnUpdate: true });

  return (
    <>
      {/* Outside the section so later sections cannot stack above the fixed bar. */}
      <HubNav registerSlug={registerSlug} compact />
      <HubIntro run={run} title={content.title} photos={photos} events={events.slice(0, 6)} next={next} onReveal={reveal} />

      <section ref={root} id="top" className="relative isolate flex h-[100svh] min-h-[700px] flex-col justify-end overflow-hidden bg-[#06142b] text-white lg:min-h-[640px]">
        <div data-stage aria-hidden="true" className="miv-hero-stage absolute inset-0 -z-10">
          <div data-slices className="absolute -inset-x-[16%] inset-y-0 flex gap-2 lg:left-[37%] lg:right-[-9%] lg:gap-3">
            {photos.map((image, index) => (
              <div key={index} data-slice-scroll className="relative -my-[16%] min-w-0 flex-1">
                <div data-slice className={`absolute inset-0 -skew-x-12 overflow-hidden ${tints[index]}`}>
                  <img data-slice-photo src={image} {...photoSet(image, '(min-width: 1024px) 70vw, 180vw')} style={backdropFocus(image)} alt="" className="absolute left-1/2 top-0 h-full w-[max(170%,34vw)] max-w-none -translate-x-1/2 skew-x-12 object-cover opacity-60 mix-blend-luminosity" />
                </div>
              </div>
            ))}
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,20,43,.45),rgba(6,20,43,.25)_30%,rgba(6,20,43,.94)_62%,#06142b)] lg:bg-[linear-gradient(90deg,#06142b_26%,rgba(6,20,43,.82)_46%,rgba(6,20,43,.18)_72%,rgba(6,20,43,.3)),linear-gradient(0deg,#06142b,transparent_34%)]" />
        </div>

        <div data-stage className="miv-hero-stage relative mx-auto grid w-full max-w-[1680px] px-5 pb-6 sm:px-10 lg:h-full lg:content-end lg:px-[max(40px,5vw)] lg:pb-[5svh]">
          <div data-name-scroll className="relative z-[3] [grid-area:1/1] self-start lg:z-0"><HeroName /></div>

          {/* The couple stand in front of the name. */}
          <div data-couple-scroll aria-hidden="true" className="pointer-events-none absolute z-[1] bottom-[calc(100%-120px)] left-1/2 -translate-x-1/2 sm:left-auto sm:right-0 sm:translate-x-0 lg:bottom-0 lg:right-[2vw] min-[1700px]:right-[-2vw]">
            <div data-couple-pointer className="will-change-transform"><div data-couple-intro>
              <img src={cutout} {...photoSet(cutout, '(min-width: 1024px) 46vw, 88vw')} alt="" fetchPriority="high" width={1600} height={1893} className="block h-auto w-[88vw] max-w-[440px] [mask-image:linear-gradient(#000_52%,transparent_88%)] lg:h-[min(84svh,53vw)] lg:w-auto lg:max-w-none lg:[mask-image:linear-gradient(#000_78%,transparent)]" />
            </div></div>
          </div>

          <div className="relative z-[2] flex flex-col items-start [grid-area:1/1]">
            {/* Holds the space the name occupies behind this column. */}
            <div aria-hidden="true" className={`invisible ${nameClass}`}>{nameWords.map((word) => <span key={word} className="block">{word}</span>)}</div>
            <div data-copy className="flex flex-col items-start">
              <h1 className="m-0 mt-2 !font-[family-name:var(--font-quote)] text-[clamp(20px,5.6vw,30px)] font-normal italic leading-[1.1] lg:mt-3 lg:text-[clamp(26px,2.3vw,38px)]"><span className="sr-only">{nameWords.join(' ')}: </span>{content.title}</h1>
              {content.subtitle && <p className="m-0 mt-3 hidden max-w-[470px] text-[17px] leading-normal text-[#c9d8e8] lg:block [@media(max-height:820px)]:!hidden">{content.subtitle}</p>}
              {next && <Countdown event={next} />}
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-3 lg:mt-6">
                <button type="button" onClick={() => openRegistration({ event: registerSlug })} className="-skew-x-6 bg-[#c8322a] px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-white hover:text-[#06142b] lg:px-8 lg:py-4"><span className="block skew-x-6">{content.primary_label || 'Register Now'}</span></button>
                <Link href="/events" className="-skew-x-6 border-2 border-white/70 px-5 py-3 text-base font-bold text-white transition-colors hover:bg-white hover:text-[#06142b] lg:px-7 lg:py-3.5"><span className="block skew-x-6">{content.secondary_label || 'View all events'}</span></Link>
                <button type="button" onClick={replay} className="hidden px-3 py-3 text-[15px] font-semibold text-[#c9d8e8] underline decoration-white/30 underline-offset-[6px] transition-colors hover:text-white motion-safe:lg:block">Replay intro</button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Ticker events={events} tagline={content.eyebrow} />
    </>
  );
}

function Countdown({ event }: { event: HubEvent }) {
  const parts = useCountdown(event.starts_at ? Date.parse(event.starts_at) : undefined).match(/\d+/g) ?? ['–', '–', '–'];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mt-5">
      <span className="flex gap-1.5" role="timer" aria-label={`${parts[0]} days, ${parts[1]} hours and ${parts[2]} minutes to ${event.short_name}`}>
        {['days', 'hrs', 'mins'].map((unit, index) => (
          <span key={unit} aria-hidden="true" className="flex w-[62px] flex-col items-center border-b-[3px] border-[#c8322a] bg-white/10 pb-1.5 pt-2 lg:w-[70px]">
            <span className="font-display text-2xl leading-tight tabular-nums lg:text-[28px]">{parts[index]}</span>
            <span className="text-[13px] leading-none text-[#c9d8e8]">{unit}</span>
          </span>
        ))}
      </span>
      <Link href={`/events/${event.slug}`} className="group flex flex-col">
        <span className="text-[17px] font-bold leading-snug underline-offset-4 group-hover:underline">{event.short_name}</span>
        <span className="text-[15px] leading-snug text-[#c9d8e8]">{event.date_label}</span>
      </Link>
    </div>
  );
}

/** What is coming up, passing by under the hero. Pauses on hover; still for reduced motion. */
function Ticker({ events, tagline }: { events: HubEvent[]; tagline: string }) {
  const root = useRef<HTMLDivElement>(null);
  const dated = events.filter((event) => event.starts_at);
  const items = [tagline, ...(dated.length ? dated : events.slice(0, 6)).map((event) => `${event.short_name}, ${event.date_label}`)].filter(Boolean);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      const loop = gsap.to('[data-track]', { xPercent: -50, duration: Math.max(24, items.length * 9), ease: 'none', repeat: -1 });
      const bar = root.current;
      const slow = () => gsap.to(loop, { timeScale: 0, duration: 0.6 });
      const resume = () => gsap.to(loop, { timeScale: 1, duration: 0.6 });
      bar?.addEventListener('pointerenter', slow);
      bar?.addEventListener('pointerleave', resume);
      return () => { bar?.removeEventListener('pointerenter', slow); bar?.removeEventListener('pointerleave', resume); };
    });
  }, { scope: root, dependencies: [items.join()], revertOnUpdate: true });
  return (
    <div ref={root} className="relative overflow-hidden bg-[#c8322a] py-3 text-white lg:py-3.5">
      <div data-track className="flex w-max">
        {[0, 1, 2, 3].map((copy) => (
          <ul key={copy} aria-hidden={copy > 0} className="m-0 flex list-none items-center p-0 font-display text-lg uppercase leading-tight lg:text-xl">
            {items.map((item) => <li key={item} className="flex items-center whitespace-nowrap"><span className="px-6">{item}</span><span aria-hidden="true" className="h-4 w-2.5 -skew-x-12 bg-white/45" /></li>)}
          </ul>
        ))}
      </div>
    </div>
  );
}

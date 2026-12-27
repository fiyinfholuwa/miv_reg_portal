'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect, type RefObject } from 'react';

gsap.registerPlugin(useGSAP, ScrollTrigger, CustomEase);
// One curve for everything that enters: quick to leave, long and soft to settle.
CustomEase.create('settle', '0.16, 1, 0.3, 1');
// And one for things that open or travel.
CustomEase.create('glide', '0.76, 0, 0.18, 1');
export { gsap, ScrollTrigger, useGSAP };

export const MOTION_OK = '(prefers-reduced-motion: no-preference)';

/** Splits text into masked words so a heading can rise into place. */
export function Words({ text }: { text: string }) {
  return (
    <>
      {text.split(/\s+/).filter(Boolean).map((word, index) => (
        <span key={`${word}-${index}`}>
          {index > 0 && ' '}
          <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom"><span data-word className="inline-block origin-bottom-left">{word}</span></span>
        </span>
      ))}
    </>
  );
}

/** A figure whose digits roll into place. The final digit is on top, so it reads correctly without motion. */
export function RollingNumber({ value }: { value: string }) {
  return (
    <>
      {[...value].map((character, position) => {
        const digit = Number(character);
        const reel = /\d/.test(character) ? Array.from({ length: 7 + position }, (_, step) => (digit - step + 20) % 10) : [character];
        return (
          <span key={position} aria-hidden="true" className="block h-[1.2em] overflow-hidden">
            <span data-reel className="block">{reel.map((item, step) => <span key={step} className="block h-[1.2em] leading-[1.2]">{item}</span>)}</span>
          </span>
        );
      })}
    </>
  );
}

/**
 * Section motion, driven by data attributes inside `scope`:
 *   data-words     heading whose <Words> rise once when it enters
 *   data-numbers   figure whose <RollingNumber> digits roll once
 *   data-rise      group whose direct children fade up in sequence
 *   data-line      divider that draws from the left
 *   data-wipe      image frame that opens from the bottom edge
 *   data-parallax  image that drifts inside its frame while scrolling
 *   data-float     block that drifts by the given number of pixels
 *   data-panel     (on the scope itself) section that arrives on a slanted edge and levels out
 * Nothing runs when the visitor prefers reduced motion, and content is fully
 * visible by default, so the page never depends on this script.
 */
export function useSectionMotion(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = []) {
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector, scope.current);
      const once = (trigger: Element, start = 'top 86%') => ({ trigger, start, once: true });

      all('[data-words]').forEach((heading) => {
        gsap.from(heading.querySelectorAll('[data-word]'), { yPercent: 120, rotation: 5, duration: 1.3, ease: 'settle', stagger: 0.07, scrollTrigger: once(heading) });
      });
      all('[data-numbers]').forEach((figure, index) => {
        gsap.from(figure.querySelectorAll('[data-reel]'), { y: (_, reel: HTMLElement) => -(reel.offsetHeight - reel.offsetHeight / reel.childElementCount), duration: 2, delay: index * 0.12, ease: 'settle', stagger: 0.09, scrollTrigger: once(figure, 'top 92%') });
      });
      all('[data-rise]').forEach((group) => {
        gsap.from(group.children, { y: 32, opacity: 0, duration: 1.2, ease: 'settle', stagger: 0.09, clearProps: 'transform,opacity', scrollTrigger: once(group) });
      });
      all('[data-line]').forEach((line) => {
        gsap.from(line, { scaleX: 0, transformOrigin: 'left center', duration: 1.5, ease: 'settle', scrollTrigger: once(line, 'top 94%') });
      });
      all('[data-wipe]').forEach((frame, index) => {
        gsap.from(frame, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.5, delay: (index % 2) * 0.14, ease: 'glide', clearProps: 'clipPath', scrollTrigger: once(frame, 'top 92%') });
      });
      all('[data-parallax]').forEach((image) => {
        gsap.fromTo(image, { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none', scrollTrigger: { trigger: image.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      all('[data-float]').forEach((block) => {
        const distance = Number(block.dataset.float);
        gsap.fromTo(block, { y: distance }, { y: -distance, ease: 'none', scrollTrigger: { trigger: scope.current, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      (scope.current?.matches('[data-panel]') ? [scope.current] : []).forEach((panel) => {
        const lean = Math.round(window.innerWidth * 0.11);
        gsap.fromTo(panel, { clipPath: `polygon(0px ${lean}px, 100% 0px, 100% 100%, 0px 100%)` }, { clipPath: 'polygon(0px 0px, 100% 0px, 100% 100%, 0px 100%)', ease: 'none', scrollTrigger: { trigger: panel, start: 'top bottom', end: 'top 10%', scrub: true } });
      });
    });
  }, { scope, dependencies, revertOnUpdate: true });
}

/** Where a nav anchor should land. The About statement is only fully lit near the end of its track. */
function anchorPosition(target: HTMLElement) {
  const top = target.getBoundingClientRect().top + window.scrollY;
  return target.id === 'about' ? top + (target.offsetHeight - window.innerHeight) * 0.97 : top;
}

/**
 * Momentum scrolling, kept in step with ScrollTrigger. It eases the real scroll
 * position, so sticky and fixed elements, find-in-page and the scrollbar still
 * work. Dialogs keep their own native scrolling.
 */
export function useSmoothScroll() {
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      const lenis = new Lenis({ lerp: 0.09, prevent: (node) => Boolean(node.closest('[role="dialog"], [data-intro]')) });
      const tick = (time: number) => lenis.raf(time * 1000);
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      // Runs before next/link, which skips clicks that are already handled.
      const onClick = (event: MouseEvent) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = (event.target as Element | null)?.closest?.('a[href^="/#"]');
        const target = link && document.getElementById(link.getAttribute('href')!.slice(2));
        if (!target) return;
        event.preventDefault();
        window.history.pushState(window.history.state, '', link.getAttribute('href')!);
        lenis.scrollTo(anchorPosition(target), { duration: 1.6, easing: (t) => 1 - (1 - t) ** 4 });
      };
      document.addEventListener('click', onClick, true);
      return () => {
        document.removeEventListener('click', onClick, true);
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });
    return () => media.revert();
  }, []);
}

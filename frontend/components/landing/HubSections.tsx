'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { photoSet } from '../../lib/photos';
import { openPartner } from './HubChrome';
import { naira, nextEvent, openRegistration, useHubProducts, type HubEvent } from './hub-data';
import { MOTION_OK, RollingNumber, Words, gsap, useGSAP, useSectionMotion } from './motion';
import type { SiteContent } from '../../lib/site-content';

const label = 'm-0 text-base font-semibold text-[#c8322a]';
export const sectionTitle = 'm-0 !font-display text-[32px] font-normal uppercase leading-[1.1] [text-wrap:balance] sm:text-[40px] lg:text-[min(3.6vw,52px)]';
const container = 'mx-auto w-full max-w-[1440px] px-5 sm:px-10 lg:px-[72px]';
const textLink = 'font-semibold underline decoration-2 underline-offset-[6px] transition';
const isExternal = (url: string) => /^https?:\/\//.test(url);

function SmartLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return isExternal(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}<span className="sr-only"> (opens in a new tab)</span></a>
    : <Link href={href} className={className}>{children}</Link>;
}

/**
 * A tilted photo opens to fill the screen while the page scrolls, then the
 * statement lights up word by word. The tall track plus a sticky stage does the
 * pinning, so without motion it is simply a full-screen photo with text.
 */
export function AboutSection({ content, image }: { content: SiteContent['about']; image: string }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root.current, start: 'top 60%', end: 'bottom bottom', scrub: true } })
        .fromTo('[data-frame]', { clipPath: 'polygon(38% 12%, 84% 12%, 66% 88%, 20% 88%)' }, { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', duration: 1.2, ease: 'power1.inOut' }, 0)
        .fromTo('[data-film-image]', { scale: 1.3 }, { scale: 1, duration: 1.6 }, 0)
        .fromTo('[data-ghost]', { xPercent: 12 }, { xPercent: -42, duration: 1.4 }, 0)
        .from('[data-shade]', { opacity: 0, duration: 0.4 }, 1.1)
        .from('[data-film-text]', { opacity: 0, duration: 0.2 }, 1.3)
        .from('[data-lit]', { opacity: 0.14, stagger: 0.04, duration: 0.12 }, 1.4)
        .from('[data-film-link]', { opacity: 0, y: 16, duration: 0.2 }, '>')
        .to({}, { duration: 0.35 });
    });
  }, { scope: root, dependencies: [content, image], revertOnUpdate: true });

  const lit = (text: string, className: string) => text.split(/\s+/).filter(Boolean).map((word, index) => <span key={index} data-lit className={className}>{word}{' '}</span>);
  return (
    <section ref={root} id="about" className="relative bg-[#06142b] text-white motion-safe:h-[320svh]">
      <div className="sticky top-0 flex min-h-[100svh] items-end overflow-hidden">
        <span data-ghost aria-hidden="true" className="absolute left-0 top-1/2 hidden -translate-y-1/2 whitespace-nowrap font-display text-[34svh] uppercase leading-none text-white/[.07] motion-safe:block">Understanding of the times</span>
        <div data-frame className="absolute inset-0 overflow-hidden">
          <img data-film-image src={image} {...photoSet(image, '(min-width: 1024px) 110vw, 300vw')} alt="" className="h-full w-full object-cover" />
          <div data-shade className="absolute inset-0 bg-[linear-gradient(20deg,rgba(6,20,43,.96)_15%,rgba(6,20,43,.8)_55%,rgba(6,20,43,.55))]" />
        </div>
        <div data-film-text className={`${container} relative flex flex-col items-start gap-5 pb-14 pt-28 lg:pb-20`}>
          <h2 className="m-0 text-base font-semibold text-[#f0bdb6]">{content.eyebrow}</h2>
          <p className="m-0 max-w-[1100px] text-[25px] font-medium leading-[1.25] tracking-[-0.01em] sm:text-[36px] lg:text-[46px] lg:leading-[1.2]">
            {lit(content.lead, 'text-white')}{lit(content.body ?? '', 'text-[#a9b7c9]')}
          </p>
          {content.link_url && <div data-film-link><SmartLink href={content.link_url} className="inline-block -skew-x-6 border-2 border-white/70 px-7 py-3.5 text-base font-bold text-white transition-colors duration-300 hover:bg-white hover:text-[#06142b]"><span className="inline-block skew-x-6">{content.link_label || 'Learn more'}</span></SmartLink></div>}
        </div>
      </div>
    </section>
  );
}

export function StatsSection({ content, images }: { content: SiteContent['stats']; images: string[] }) {
  const root = useRef<HTMLElement>(null);
  const stats = content.items;
  useSectionMotion(root, [content, images.join()]);
  return (
    <section ref={root} className={`${container} grid gap-x-16 gap-y-8 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[1fr_auto] lg:py-24`}>
      <div className="flex flex-col gap-3 lg:self-end">
        <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.heading} /></h2>
        {content.subheading && <p className="m-0 max-w-[440px] text-base leading-[1.6] text-[#4d5460] sm:text-[17px]">{content.subheading}</p>}
      </div>
      {images.length > 0 && (
        <div className={`grid gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${images.length > 1 ? 'grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]' : ''}`}>
          {images.slice(0, 2).map((image, index) => (
            <div key={index} data-wipe className={`h-[220px] overflow-hidden sm:h-[340px] lg:h-[400px] ${index === 1 ? 'mt-8 lg:mt-12' : 'mb-8 lg:mb-12'}`}><img data-parallax src={image} {...photoSet(image, '(min-width: 1024px) 50vw, 100vw')} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
          ))}
        </div>
      )}
      {stats.length > 0 && (
        <dl className="m-0 flex flex-wrap gap-x-8 gap-y-5 text-[#00203f] sm:gap-x-12 lg:col-start-1 lg:row-start-2 lg:self-start">
          {stats.map((stat, index) => (
            <div key={`${stat.label}-${index}`} className="flex flex-col-reverse">
              <dt className="text-[15px] text-[#4d5460]">{stat.label}</dt>
              <dd data-numbers className="m-0 flex font-display text-[38px] leading-[1.2] text-[#c8322a] lg:text-[min(4vw,56px)]">
                <span className="sr-only">{stat.value}</span><RollingNumber value={stat.value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function RegisterButton({ event, prominent }: { event: HubEvent; prominent?: boolean }) {
  if (!event.registration_open) return <span className="text-[15px] font-medium text-[#4d5460]">Registration opens soon</span>;
  return (
    <button
      type="button"
      aria-label={`Register for ${event.title}`}
      onClick={() => openRegistration({ event: event.slug })}
      className={`-skew-x-6 font-bold transition-colors duration-300 ${prominent ? 'bg-[#c8322a] px-8 py-4 text-base text-white hover:bg-[#06142b]' : 'border-2 border-[#00203f]/25 px-5 py-2.5 text-[15px] text-[#00203f] hover:border-[#c8322a] hover:bg-[#c8322a] hover:text-white'}`}
    >
      <span className="block skew-x-6">Register</span>
    </button>
  );
}

/** Dated gatherings first, soonest at the top; undated ones keep their saved order. */
export function byDate(a: HubEvent, b: HubEvent) {
  const time = (event: HubEvent) => (event.starts_at ? Date.parse(event.starts_at) : Infinity);
  const [first, second] = [time(a), time(b)];
  return first === second ? 0 : first - second;
}

export function EventsSection({ events, content }: { events: HubEvent[]; content: SiteContent['events'] }) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const featured = events.filter((event) => event.is_featured).slice(0, 6);
  const list = (featured.length ? featured : events.slice(0, 6)).slice().sort(byDate);
  const lead = nextEvent(events) ?? list[0];
  const rest = list.filter((event) => event.slug !== lead?.slug).slice(0, 5);
  const shown = Math.min(active, Math.max(0, rest.length - 1));
  const previous = useRef(shown);
  useSectionMotion(root, [events, content]);

  // The photo beside the programme wipes to whichever event is being read.
  useGSAP(() => {
    const frames = gsap.utils.toArray<HTMLElement>('[data-preview]');
    const from = previous.current;
    previous.current = shown;
    if (from === shown || !frames[shown]) return;
    const still = !window.matchMedia(MOTION_OK).matches;
    frames.forEach((frame, index) => gsap.set(frame, { zIndex: index === shown ? 2 : index === from ? 1 : 0 }));
    gsap.fromTo(frames[shown], { clipPath: shown > from ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: still ? 0 : 0.9, ease: 'settle', overwrite: true });
    if (!still) gsap.fromTo(frames[shown].querySelector('img'), { scale: 1.2 }, { scale: 1, duration: 1.3, ease: 'settle', overwrite: true });
  }, { scope: root, dependencies: [shown] });

  return (
    <section ref={root} id="events" className="scroll-mt-20 bg-white py-14 sm:py-20 lg:py-24">
      <div className={container}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div className="flex flex-col gap-3"><p className={label}>{content.eyebrow}</p><h2 data-words className={`${sectionTitle} max-w-[960px] text-[#00203f]`}><Words text={content.heading} /></h2></div>
          {content.subheading && <p className="m-0 max-w-[340px] text-base leading-[1.6] text-[#4d5460] lg:pb-1">{content.subheading}</p>}
        </div>
      </div>

      {lead && (
        <div className={container}>
        <article className="relative mt-8 flex min-h-[380px] items-end overflow-hidden bg-[#06142b] text-white lg:mt-10 lg:min-h-[420px]">
          {lead.image && <div data-wipe className="absolute inset-0 overflow-hidden"><img data-parallax src={lead.image} {...photoSet(lead.image, '(min-width: 1024px) 105vw, 190vw')} alt="" loading="lazy" className="h-full w-full object-cover" /></div>}
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,20,43,.94)_4%,rgba(6,20,43,.35)_55%,rgba(6,20,43,.1))]" />
          <div className={`relative grid w-full gap-5 px-5 pb-6 pt-28 sm:px-8 sm:pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:px-10 lg:pb-9`}>
            <div data-rise>
              <p className="m-0 font-display text-[28px] leading-[1.15] text-[#ff8d80] lg:text-[40px]">{lead.date_label}</p>
              <h3 className="m-0 mt-1 max-w-[640px] text-[21px] font-semibold leading-[1.2] tracking-[-0.01em] [text-wrap:balance] lg:text-[28px]"><Link href={`/events/${lead.slug}`} className="underline-offset-[6px] hover:underline">{lead.title}</Link></h3>
              <p className="m-0 mt-2 max-w-[560px] text-base leading-[1.5] text-[#dceaf5]">{lead.summary}{lead.location && <span className="block font-semibold text-white">{lead.location}</span>}</p>
            </div>
            <div className="lg:pb-1"><RegisterButton event={lead} prominent /></div>
          </div>
        </article>
        </div>
      )}

      {rest.length > 0 && (
        <div className={`${container} mt-6 grid gap-10 lg:mt-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-16`}>
          <div>
            <ul className="m-0 list-none p-0">
              {rest.map((event, index) => (
                <li key={event.slug} onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} className="relative">
                  <span data-line aria-hidden="true" className={`absolute inset-x-0 top-0 h-px bg-[#c4cfdb] ${index === 0 ? 'hidden' : ''}`} />
                  <div data-rise className="grid grid-cols-[108px_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center lg:py-[18px]">
                    {event.image && <img src={event.image} {...photoSet(event.image, '150px')} alt="" loading="lazy" className="aspect-[4/3] w-full bg-[#06142b] object-cover sm:hidden" />}
                    <div>
                      <p className={`m-0 font-display text-[16px] leading-tight lg:text-[17px] ${event.starts_at ? 'text-[#c8322a]' : 'text-[#667180]'}`}>{event.date_label}</p>
                      <h3 className={`m-0 mt-1 text-[18px] font-semibold leading-[1.25] tracking-[-0.01em] transition-colors duration-300 lg:text-[21px] ${index === shown ? 'text-[#00203f] lg:text-[#c8322a]' : 'text-[#00203f]'}`}><Link href={`/events/${event.slug}`} className="underline-offset-[5px] hover:underline">{event.title}</Link></h3>
                      <p className="m-0 mt-1 text-[15px] leading-[1.5] text-[#4d5460]">{event.summary}</p>
                    </div>
                    <div className="col-start-2"><RegisterButton event={event} /></div>
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/events" className={`${textLink} mt-6 inline-block text-[17px] text-[#c8322a] decoration-[#c8322a]/35 hover:decoration-[#c8322a]`}>See all events</Link>
          </div>
          <div aria-hidden="true" className="sticky top-28 hidden aspect-[27/20] self-start overflow-hidden bg-[#06142b] lg:block">
            {rest.map((event, index) => (
              <div key={event.slug} data-preview className="absolute inset-0 overflow-hidden" style={{ zIndex: index === 0 ? 1 : 0 }}>
                {event.image && <img src={event.image} {...photoSet(event.image, '50vw')} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const portraits = [
  { src: '/images/photos/hd/samson-portrait-1600.webp', alt: 'Rev. Samson Ajetomobi' },
  { src: '/images/photos/lp-host-2.webp', alt: 'Rev. Stella Ajetomobi' },
];

export function HostsSection({ content }: { content: SiteContent['hosts'] }) {
  const root = useRef<HTMLElement>(null);
  useSectionMotion(root, [content]);
  return (
    <section ref={root} className="bg-[#e6eff8]">
      <div className={`${container} grid gap-8 pb-16 pt-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-16 lg:py-24`}>
      {content.image
        ? <div data-wipe className="h-[300px] overflow-hidden sm:h-[420px] lg:h-[460px]"><img data-parallax src={content.image} {...photoSet(content.image, '(min-width: 1024px) 55vw, 125vw')} alt={content.name} loading="lazy" className="h-full w-full object-cover" /></div>
        : <div className="grid grid-cols-2 gap-3 sm:gap-4">{portraits.map((portrait, index) => <div key={portrait.src} data-wipe className={index === 1 ? 'mt-8 lg:mt-14' : 'mb-8 lg:mb-14'}><img src={portrait.src} {...photoSet(portrait.src, '(min-width: 1024px) 24vw, 46vw')} alt={portrait.alt} width={560} height={544} loading="lazy" className="aspect-[560/544] h-auto w-full rounded-[7%] object-cover" /></div>)}</div>}
      <div className="flex flex-col items-start justify-center gap-4">
        {content.eyebrow && <p className={label}>{content.eyebrow}</p>}
        <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.name} /></h2>
        <div data-rise className="flex flex-col gap-4">{content.paragraphs.map((paragraph, index) => <p key={index} className="m-0 max-w-[620px] text-base leading-[1.65] text-[#3b4553] [text-wrap:pretty]">{paragraph}</p>)}</div>
        {content.link_url && <SmartLink href={content.link_url} className={`${textLink} text-[17px] text-[#c8322a] decoration-[#c8322a]/35 hover:decoration-[#c8322a]`}>{content.link_label || 'Read more'}</SmartLink>}
      </div>
      </div>
    </section>
  );
}

export function ShopSection({ content }: { content: SiteContent['shop'] }) {
  const products = useHubProducts();
  const root = useRef<HTMLElement>(null);
  useSectionMotion(root, [products, content]);
  return (
    <section ref={root} id="shop" className={`${container} scroll-mt-20 py-14 sm:py-20 lg:py-24`}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="flex flex-col gap-3"><p className={label}>{content.eyebrow}</p><h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.heading} /></h2></div>
        <Link href="/shop" className="-skew-x-6 border-2 border-[#00203f]/25 px-5 py-2.5 text-[15px] font-bold text-[#00203f] transition-colors duration-300 hover:border-[#c8322a] hover:bg-[#c8322a] hover:text-white lg:mb-1"><span className="block skew-x-6">Visit the shop</span></Link>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:mt-10 lg:grid-cols-4">
        {products.map((product) => (
          <Link key={product.id ?? product.name} href={product.href} className="group flex flex-col gap-3">
            {/* Product shots are landscape, front and back side by side. */}
            <span data-wipe className="block aspect-[4/3] overflow-hidden bg-[#f4eddc]"><img src={product.image || '/images/miv-logo.png'} {...photoSet(product.image, '(min-width: 1024px) 28vw, 58vw')} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-1000 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" /></span>
            <span className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
              <span className="text-base font-semibold leading-snug text-[#00203f] underline-offset-[5px] group-hover:underline">{product.name}</span>
              <span className="font-display text-[17px] tabular-nums text-[#c8322a]">{naira(product.price)}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

const partnerPhoto = '/images/photos/hd/pray-over-2560.webp';

export function PartnerSection({ content }: { content: SiteContent['partner'] }) {
  const root = useRef<HTMLElement>(null);
  const image = content.image || partnerPhoto;
  useSectionMotion(root, [content]);
  return (
    <section ref={root} id="partner" className="scroll-mt-16 bg-[#b32a23] text-white">
      <div className={`${container} grid gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:py-24`}>
        <div className="flex flex-col items-start">
          <h2 data-words className={sectionTitle}><Words text={content.heading} /></h2>
          {content.body && <p className="m-0 mt-4 max-w-[520px] text-base leading-[1.6] text-white sm:text-[17px]">{content.body}</p>}
        <ul className="m-0 mt-5 w-full list-none p-0" aria-label="Ways to partner">
          {content.types.map((type, index) => (
            <li key={type} className="relative">
              <span data-line aria-hidden="true" className={`absolute inset-x-0 top-0 h-px bg-white/45 ${index === 0 ? 'hidden' : ''}`} />
              {/* Opens the form with this choice already selected. */}
              <button type="button" onClick={() => openPartner(type)} className="group relative flex w-full items-center justify-between gap-6 overflow-hidden py-3.5 text-left font-display text-[20px] uppercase leading-[1.2] lg:text-[23px]">
                <span aria-hidden="true" className="absolute inset-0 origin-bottom scale-y-0 bg-white transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100" />
                <span className="relative transition-[transform,color] duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:translate-x-5 group-hover:text-[#a3211b] group-focus-visible:translate-x-5 group-focus-visible:text-[#a3211b]">{type}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="relative h-5 w-5 flex-none transition-[transform,color] duration-500 group-hover:-translate-x-5 group-hover:text-[#a3211b] group-focus-visible:text-[#a3211b] lg:h-6 lg:w-6"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
              </button>
            </li>
          ))}
        </ul>
          <button type="button" onClick={() => openPartner()} className="mt-6 -skew-x-6 bg-white px-7 py-3.5 text-base font-bold text-[#a3211b] transition-colors duration-300 hover:bg-[#06142b] hover:text-white"><span className="block skew-x-6">{content.button_label || 'Partner with us'}</span></button>
        </div>
        <div data-wipe className="relative h-[260px] overflow-hidden sm:h-[400px] lg:h-auto"><img data-parallax src={image} {...photoSet(image, '(min-width: 1024px) 55vw, 110vw')} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /></div>
      </div>
    </section>
  );
}

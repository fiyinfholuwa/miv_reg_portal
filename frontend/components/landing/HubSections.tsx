'use client';

import Link from 'next/link';
import { useRef, useState, type PointerEvent } from 'react';
import { photoSet } from '../../lib/photos';
import { openPartner } from './HubChrome';
import { naira, nextEvent, openRegistration, useHubProducts, type HubEvent } from './hub-data';
import { MOTION_OK, RollingNumber, Words, gsap, useGSAP, useSectionMotion } from './motion';
import type { SiteContent } from '../../lib/site-content';

const label = 'm-0 text-base font-semibold text-[#c8322a]';
export const sectionTitle = 'm-0 !font-display text-[38px] font-normal uppercase leading-[1.08] [text-wrap:balance] sm:text-[50px] lg:text-[64px]';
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
          <img data-film-image src={image} alt="" className="h-full w-full object-cover" />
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
    <section ref={root} className={`${container} py-20 sm:py-28 lg:py-36`}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center lg:gap-20">
        <div className="flex flex-col gap-5">
          <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.heading} /></h2>
          {content.subheading && <p className="m-0 max-w-[440px] text-[17px] leading-[1.6] text-[#4d5460] sm:text-lg">{content.subheading}</p>}
        </div>
        {images.length > 0 && (
          <div className="grid grid-cols-6 items-end gap-3 sm:gap-4">
            {images.slice(0, 2).map((image, index) => (
              <div key={index} data-wipe className={`overflow-hidden ${images.length === 1 ? 'col-span-6 aspect-[8/5]' : index === 0 ? 'col-span-4 aspect-[8/7]' : 'col-span-2 aspect-[3/5]'}`}><img data-parallax src={image} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
            ))}
          </div>
        )}
      </div>
      {stats.length > 0 && (
        <dl className="m-0 mt-14 flex flex-col gap-7 sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-12 lg:mt-24">
          {stats.map((stat, index) => (
            <div key={`${stat.label}-${index}`} className="flex flex-col-reverse">
              <dt className="text-[17px] text-[#4d5460]">{stat.label}</dt>
              <dd data-numbers className="m-0 flex font-display text-[84px] leading-[1.2] text-[#0f4c85] lg:text-[min(11vw,168px)]">
                <span className="sr-only">{stat.value}</span><RollingNumber value={stat.value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function RegisterButton({ event, prominent }: { event: HubEvent; prominent?: boolean }) {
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
function byDate(a: HubEvent, b: HubEvent) {
  const time = (event: HubEvent) => (event.starts_at ? Date.parse(event.starts_at) : Infinity);
  const [first, second] = [time(a), time(b)];
  return first === second ? 0 : first - second;
}

export function EventsSection({ events, content }: { events: HubEvent[]; content: SiteContent['events'] }) {
  const root = useRef<HTMLElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const featured = events.filter((event) => event.is_featured).slice(0, 6);
  const list = (featured.length ? featured : events.slice(0, 6)).slice().sort(byDate);
  const lead = nextEvent(events) ?? list[0];
  const rest = list.filter((event) => event.slug !== lead?.slug).slice(0, 5);
  useSectionMotion(root, [events, content]);

  // A photo of the hovered event follows the cursor down the programme.
  const { contextSafe } = useGSAP(() => { gsap.set(preview.current, { xPercent: -50, yPercent: -50, scale: 0.7, autoAlpha: 0 }); }, { scope: root });
  const canPreview = () => window.matchMedia(`${MOTION_OK} and (hover: hover) and (pointer: fine) and (min-width: 1024px)`).matches;
  const showPreview = contextSafe((event: PointerEvent<HTMLElement>, image: string | null) => {
    if (!image || !canPreview()) return;
    setPreviewImage(image);
    if (Number(gsap.getProperty(preview.current, 'opacity')) < 0.05) gsap.set(preview.current, { x: event.clientX, y: event.clientY });
    gsap.to(preview.current, { autoAlpha: 1, scale: 1, duration: 0.8, ease: 'settle', overwrite: 'auto' });
  });
  const movePreview = contextSafe((event: PointerEvent<HTMLElement>) => { if (canPreview()) gsap.to(preview.current, { x: event.clientX + 40, y: event.clientY, rotation: gsap.utils.clamp(-7, 7, event.movementX * 0.6), duration: 1, ease: 'settle', overwrite: 'auto' }); });
  const hidePreview = contextSafe(() => { gsap.to(preview.current, { autoAlpha: 0, scale: 0.85, rotation: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' }); });

  return (
    <section ref={root} id="events" className="scroll-mt-20 bg-white py-16 sm:py-24 lg:py-28">
      <div className={container}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
          <div className="flex flex-col gap-3"><p className={label}>{content.eyebrow}</p><h2 data-words className={`${sectionTitle} max-w-[820px] text-[#00203f]`}><Words text={content.heading} /></h2></div>
          {content.subheading && <p className="m-0 max-w-[340px] text-base leading-[1.55] text-[#4d5460]">{content.subheading}</p>}
        </div>

        {lead && (
          <article className="mt-10 grid overflow-hidden bg-[#e6eff8] lg:mt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            {lead.image && <div className="lg:[clip-path:polygon(0_0,100%_0,86%_100%,0_100%)]"><div data-wipe className="aspect-[3/2] h-full w-full overflow-hidden"><img data-parallax src={lead.image} alt="" loading="lazy" className="h-full w-full object-cover" /></div></div>}
            <div className="flex flex-col items-start justify-center gap-4 px-6 py-8 sm:px-10 lg:py-12 lg:pl-6 lg:pr-12" data-rise>
              <p className="m-0 font-display text-[36px] leading-none text-[#c8322a] lg:text-[48px]">{lead.date_label}</p>
              <h3 className="m-0 text-[26px] font-semibold leading-[1.15] tracking-[-0.01em] text-[#00203f] [text-wrap:balance] lg:text-[34px]"><Link href={`/events/${lead.slug}`} className="underline-offset-4 hover:underline">{lead.title}</Link></h3>
              <p className="m-0 text-[17px] leading-[1.55] text-[#3b4553]">{lead.summary}</p>
              {lead.location && <p className="m-0 text-base font-medium text-[#00203f]">{lead.location}</p>}
              <div className="mt-2"><RegisterButton event={lead} prominent /></div>
            </div>
          </article>
        )}

        <ul className="group/list m-0 mt-6 list-none p-0 lg:mt-8" onPointerMove={movePreview} onPointerLeave={hidePreview}>
          {rest.map((event, index) => (
            <li key={event.slug} onPointerEnter={(pointer) => showPreview(pointer, event.image)} className="group/row relative">
              <span data-line aria-hidden="true" className={`absolute inset-x-0 top-0 h-px bg-[#c4cfdb] ${index === 0 ? 'hidden' : ''}`} />
              <div data-rise className="grid gap-x-8 gap-y-2 py-6 transition-opacity duration-500 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-center lg:grid-cols-[260px_minmax(0,1fr)_auto] lg:py-7 [@media(hover:hover)]:group-hover/list:opacity-40 [@media(hover:hover)]:group-hover/row:!opacity-100 group-focus-within/row:!opacity-100">
              <span className={`font-display text-[22px] leading-none lg:text-[27px] ${event.starts_at ? 'text-[#c8322a]' : 'text-[#667180]'}`}>{event.date_label}</span>
              <div><div className="transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] motion-safe:lg:group-hover/row:translate-x-3">
                <h3 className="m-0 text-xl font-semibold leading-[1.25] text-[#00203f] lg:text-[22px]"><Link href={`/events/${event.slug}`} className="underline-offset-4 hover:underline">{event.title}</Link></h3>
                <p className="m-0 mt-1 text-base leading-[1.5] text-[#4d5460]">{event.summary}</p>
              </div></div>
              <div className="mt-2 sm:mt-0"><RegisterButton event={event} /></div>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/events" className={`${textLink} mt-6 inline-block text-[17px] text-[#c8322a] decoration-[#c8322a]/35 hover:decoration-[#c8322a]`}>See all events</Link>
      </div>
      <div ref={preview} aria-hidden="true" className="pointer-events-none invisible fixed left-0 top-0 z-40 h-[190px] w-[270px] overflow-hidden bg-[#0f4c85]">{previewImage && <img src={previewImage} alt="" className="h-full w-full object-cover" />}</div>
    </section>
  );
}

const portraits = [
  { src: '/images/photos/lp-host-1.webp', alt: 'Rev. Samson Ajetomobi' },
  { src: '/images/photos/lp-host-2.webp', alt: 'Rev. Stella Ajetomobi' },
];

export function HostsSection({ content }: { content: SiteContent['hosts'] }) {
  const root = useRef<HTMLElement>(null);
  useSectionMotion(root, [content]);
  return (
    <section ref={root} className="bg-[#e6eff8] py-16 sm:py-24 lg:py-32">
      <div className={`${container} grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-20`}>
        {content.image
          ? <div data-wipe className="aspect-[4/5] overflow-hidden bg-white"><img src={content.image} alt={content.name} loading="lazy" className="h-full w-full object-cover object-top" /></div>
          : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5">
              {portraits.map((portrait, index) => <div key={portrait.src} data-float={index === 0 ? 36 : -36} className={index === 1 ? 'mt-14 lg:mt-24' : 'mb-14 lg:mb-24'}><div data-wipe className="aspect-[3/4] overflow-hidden"><img data-parallax src={portrait.src} alt={portrait.alt} loading="lazy" className="h-full w-full scale-[1.16] object-cover" /></div></div>)}
            </div>
          )}
        <div className="flex flex-col items-start gap-5">
          {content.eyebrow && <p className={label}>{content.eyebrow}</p>}
          <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.name} /></h2>
          <div data-rise className="flex flex-col gap-5">{content.paragraphs.map((paragraph, index) => <p key={index} className="m-0 max-w-[620px] text-[17px] leading-[1.7] text-[#3b4553] [text-wrap:pretty]">{paragraph}</p>)}</div>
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
    <section ref={root} id="shop" className={`${container} grid scroll-mt-20 gap-8 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] lg:gap-14 lg:py-32`}>
      <div className="flex flex-col items-start gap-3 lg:sticky lg:top-32 lg:self-start">
        <p className={label}>{content.eyebrow}</p>
        <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={content.heading} /></h2>
        <Link href="/shop" className={`${textLink} mt-3 text-[17px] text-[#c8322a] decoration-[#c8322a]/35 hover:decoration-[#c8322a]`}>Visit the shop</Link>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-10">
        {products.map((product) => (
          <Link key={product.id ?? product.name} href={product.href} className="group flex flex-col gap-3">
            {/* Product shots are landscape, front and back side by side. */}
            <span data-wipe className="block aspect-[8/5] overflow-hidden bg-[#f4eddc]"><img src={product.image || '/images/miv-logo.png'} {...photoSet(product.image, '(min-width: 1024px) 32vw, 46vw')} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /></span>
            <span className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
              <span className="text-base font-semibold text-[#00203f] underline-offset-4 group-hover:underline sm:text-lg">{product.name}</span>
              <span className="text-base tabular-nums text-[#3b4553] sm:text-lg">{naira(product.price)}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function PartnerSection({ content }: { content: SiteContent['partner'] }) {
  const root = useRef<HTMLElement>(null);
  useSectionMotion(root, [content]);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      gsap.utils.toArray<HTMLElement>('[data-slide]').forEach((line, index) => {
        gsap.from(line, { x: 70 + index * 30, opacity: 0.12, ease: 'power2.out', scrollTrigger: { trigger: line, start: `top ${92 - index * 2}%`, end: 'top 58%', scrub: true } });
      });
    });
  }, { scope: root, dependencies: [content], revertOnUpdate: true });
  return (
    <section ref={root} data-panel id="partner" className="scroll-mt-16 overflow-hidden bg-[#c8322a] text-white">
      <div className={`${container} grid gap-12 py-20 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16 lg:py-32`}>
        <div className="flex flex-col items-start gap-6">
          <h2 data-words className={sectionTitle}><Words text={content.heading} /></h2>
          {content.body && <p className="m-0 max-w-[540px] text-[17px] leading-[1.65] text-[#fdeeeb] sm:text-lg">{content.body}</p>}
          <button type="button" onClick={openPartner} className="mt-2 -skew-x-6 bg-white px-8 py-4 text-base font-bold text-[#a3211b] transition-colors duration-300 hover:bg-[#06142b] hover:text-white"><span className="block skew-x-6">{content.button_label || 'Partner with us'}</span></button>
        </div>
        {content.image
          ? <div data-wipe className="aspect-[4/3] overflow-hidden"><img data-parallax src={content.image} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
          : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0 font-display text-[34px] uppercase leading-[1.15] sm:text-[48px] lg:text-[min(4.6vw,68px)]" aria-label="Ways to partner">
              {content.types.map((type) => <li key={type} data-slide>{type}</li>)}
            </ul>
          )}
      </div>
    </section>
  );
}

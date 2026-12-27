'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import RegistrationModal from '../conference/RegistrationModal';
import { photoSet } from '../../lib/photos';
import { Combobox } from '@/components/ui/combobox';
import { landingFonts } from './fonts';
import { HubFooter, HubNav } from './HubChrome';
import { RegisterButton, byDate, sectionTitle } from './HubSections';
import { nextEvent, nextEventSlug, useHubEvents, type HubEvent } from './hub-data';
import { Words, useSectionMotion, useSmoothScroll } from './motion';

const container = 'mx-auto w-full max-w-[1440px] px-5 sm:px-10 lg:px-[72px]';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const PAGE_SIZE = 12;

/** Days and month for a ticket stub: "19–24" + "Jan" from the label, else from the start date. */
function stub(event: HubEvent) {
  const match = event.date_label.match(/(\d{1,2}(?:\s?[–-]\s?\d{1,2})?)\s+([A-Za-z]{3,})/);
  if (match) return { days: match[1], month: match[2].slice(0, 3) };
  const date = new Date(event.starts_at as string);
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', ...options });
  return { days: part({ day: 'numeric' }), month: part({ month: 'short' }) };
}

/** Where a poster sits, counted back from the front of the deck. The last one waits off to the left. */
function place(depth: number, count: number) {
  if (depth === 0) return { transform: 'none', opacity: 1 };
  if (count > 2 && depth === count - 1) return { transform: 'translateX(-70%) rotate(-10deg)', opacity: 0 };
  if (depth <= 2) return { transform: `translate(${depth * 5}%, ${depth * -4.5}%) rotate(${depth * 3.5}deg) scale(${1 - depth * 0.04})`, opacity: 1 };
  return { transform: 'translate(10%, -9%) rotate(7deg) scale(.9)', opacity: 0 };
}

/** A hand of event posters: swipe, use the arrows, or register from the one in front. */
function PosterDeck({ events }: { events: HubEvent[] }) {
  const [front, setFront] = useState(0);
  const start = useRef<number | null>(null);
  const count = events.length;
  if (!count) return null;
  const move = (step: number) => setFront((current) => (current + step + count) % count);
  const release = (event: PointerEvent) => {
    const by = start.current === null ? 0 : event.clientX - start.current;
    start.current = null;
    if (count > 1 && Math.abs(by) > 45) move(by < 0 ? 1 : -1);
  };
  const arrow = 'grid h-11 w-11 place-items-center border-2 border-white/45 transition-colors duration-300 hover:border-white hover:bg-white hover:text-[#06142b]';

  return (
    <div className="mx-auto w-full max-w-[540px] pr-[7%] pt-8 lg:mx-0 lg:justify-self-end" role="group" aria-roledescription="carousel" aria-label="Featured events">
      <div
        className="relative aspect-[5/4] cursor-grab touch-pan-y select-none active:cursor-grabbing"
        onPointerDown={(event) => { start.current = event.clientX; }}
        onPointerUp={release}
        onPointerCancel={() => { start.current = null; }}
        onPointerLeave={release}
        onDragStart={(event) => event.preventDefault()}
      >
        {events.map((event, index) => {
          const depth = (index - front + count) % count;
          return (
            <article key={event.slug} inert={depth !== 0} aria-hidden={depth !== 0} className="absolute inset-0 overflow-hidden bg-[#0f4c85] text-white shadow-[0_24px_60px_rgba(0,8,24,.5)] transition-[transform,opacity] duration-700 ease-[cubic-bezier(.16,1,.3,1)]" style={{ ...place(depth, count), zIndex: count - depth }}>
              {event.image && <img src={event.image} {...photoSet(event.image, '(min-width: 640px) 620px, 110vw')} alt="" className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,20,43,.95)_6%,rgba(6,20,43,.6)_38%,transparent_66%)]" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7">
                <div className="min-w-0">
                  <p className="m-0 text-[15px] font-semibold text-[#ffb3a9] sm:text-base">{event.date_label}</p>
                  <h2 className="m-0 !font-display text-[25px] font-normal uppercase leading-[1.12] [text-wrap:balance] sm:text-[32px]"><Link href={`/events/${event.slug}`} className="underline-offset-[5px] hover:underline">{event.short_name}</Link></h2>
                </div>
                <div className="flex-none"><RegisterButton event={event} prominent /></div>
              </div>
            </article>
          );
        })}
      </div>
      {count > 1 && (
        <div className="mt-6 flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} className={arrow} aria-label="Previous event"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6" /></svg></button>
          <button type="button" onClick={() => move(1)} className={arrow} aria-label="Next event"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg></button>
          <span className="ml-3 text-[15px] tabular-nums text-[#c9d8e8]" aria-live="polite"><span className="sr-only">{events[front].short_name}, </span>{front + 1} of {count}</span>
        </div>
      )}
    </div>
  );
}

/** A dated event, drawn as an admission ticket: tear-off date stub, photo, details. */
function Ticket({ event }: { event: HubEvent }) {
  const { days, month } = stub(event);
  return (
    <li className="grid grid-cols-[92px_minmax(0,1fr)] bg-white sm:grid-cols-[132px_200px_minmax(0,1fr)] lg:grid-cols-[168px_250px_minmax(0,1fr)]">
      <div className="flex flex-col items-center justify-center border-r-2 border-dashed border-white/45 bg-[#a3211b] px-2 py-5 text-center text-white">
        <span className={`whitespace-nowrap font-display leading-[1.1] ${days.length > 2 ? 'text-[29px] sm:text-[42px] lg:text-[52px]' : 'text-[44px] sm:text-[58px] lg:text-[68px]'}`}>{days}</span>
        <span className="text-[17px] font-semibold sm:text-xl">{month}</span>
      </div>
      <div className="hidden bg-[#06142b] sm:block">{event.image && <img src={event.image} {...photoSet(event.image, '380px')} alt="" loading="lazy" className="h-full max-h-[210px] w-full object-cover" />}</div>
      <div className="flex min-w-0 flex-col items-start gap-4 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:p-8">
        <div className="min-w-0">
          <h3 className="m-0 text-[19px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#00203f] [text-wrap:balance] lg:text-[25px]"><Link href={`/events/${event.slug}`} className="underline-offset-[5px] hover:text-[#c8322a] hover:underline">{event.title}</Link></h3>
          <p className="m-0 mt-1.5 text-base leading-[1.5] text-[#4d5460]">{event.summary}</p>
          <p className="m-0 mt-1.5 text-[15px] font-semibold text-[#00203f]">{event.date_label}{event.location && <span className="block font-normal text-[#4d5460]">{event.location}</span>}</p>
        </div>
        <div className="flex-none"><RegisterButton event={event} /></div>
      </div>
    </li>
  );
}

function PhotoEvent({ event }: { event: HubEvent }) {
  return (
    <li className="group flex flex-col sm:[&:nth-child(even)]:mt-10 sm:[&:nth-child(even)]:-mb-10 lg:[&:nth-child(even)]:m-0 lg:[&:nth-child(3n+2)]:-mb-12 lg:[&:nth-child(3n+2)]:mt-12">
      <Link href={`/events/${event.slug}`} tabIndex={-1} aria-hidden="true" data-wipe className="block aspect-[3/2] overflow-hidden bg-[#06142b]">{event.image && <img src={event.image} {...photoSet(event.image, '(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 100vw')} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-1000 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.03]" />}</Link>
      <h3 className="m-0 mt-4 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#00203f] lg:text-[22px]"><Link href={`/events/${event.slug}`} className="underline-offset-[5px] hover:text-[#c8322a] hover:underline">{event.title}</Link></h3>
      <p className="m-0 mb-4 mt-1 text-base leading-[1.5] text-[#4d5460]">{event.summary}</p>
      <div className="mt-auto"><RegisterButton event={event} /></div>
    </li>
  );
}

function PhotoGroup({ heading, note, events, className }: { heading: string; note: string; events: HubEvent[]; className: string }) {
  const root = useRef<HTMLElement>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const shown = events.slice(0, limit);
  useSectionMotion(root, [shown.map((event) => event.slug).join()]);
  return (
    <section ref={root} className={className}>
      <div className={`${container} py-14 sm:py-20 lg:py-24`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text={heading} /></h2>
          <p className="m-0 max-w-[360px] text-base leading-[1.6] text-[#4d5460] lg:pb-1">{note}</p>
        </div>
        <ul className="m-0 mt-8 grid list-none gap-x-6 gap-y-10 p-0 sm:grid-cols-2 sm:pb-10 lg:mt-10 lg:grid-cols-3 lg:gap-y-12 lg:pb-12">{shown.map((event) => <PhotoEvent key={event.slug} event={event} />)}</ul>
        {events.length > limit && <button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className="mt-10 -skew-x-6 border-2 border-[#00203f]/25 px-7 py-3.5 text-base font-bold text-[#00203f] transition-colors duration-300 hover:border-[#c8322a] hover:bg-[#c8322a] hover:text-white"><span className="block skew-x-6">Show more events</span></button>}
      </div>
    </section>
  );
}

export function EventsIndexPage() {
  useSmoothScroll();
  const events = useHubEvents();
  const tickets = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [when, setWhen] = useState('all');
  // Set after mount, so the prebuilt page and the first render always agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const deck = useMemo(() => {
    const next = nextEvent(events);
    const dated = events.filter((event) => event.starts_at && (now === null || Date.parse(event.starts_at) > now - WEEK)).sort(byDate);
    return [...new Set([...(next ? [next] : []), ...dated, ...events.filter((event) => event.is_featured && !event.starts_at), ...events.filter((event) => !event.starts_at)])].slice(0, 5);
  }, [events, now]);

  const words = query.trim().toLowerCase();
  const found = events.filter((event) => !words || [event.title, event.short_name, event.summary, event.location, event.date_label].some((text) => text?.toLowerCase().includes(words)));
  // Events carry no end date, so one stays on the calendar for a week after it starts.
  const isPast = (event: HubEvent) => Boolean(event.starts_at && now !== null && Date.parse(event.starts_at) < now - WEEK);
  const dated = when === 'open' ? [] : found.filter((event) => event.starts_at && !isPast(event)).sort(byDate);
  const open = when === 'dated' ? [] : found.filter((event) => !event.starts_at);
  const past = when === 'all' ? found.filter(isPast).sort(byDate).reverse() : [];
  useSectionMotion(tickets, [dated.map((event) => event.slug).join()]);

  return (
    <main className="miv-hub">
      <RegistrationModal />
      <div className={landingFonts}>
        <HubNav registerSlug={nextEventSlug(events)} compact />
        <section className="relative isolate overflow-hidden bg-[#06142b] text-white">
          <div aria-hidden="true" className="absolute inset-y-0 right-[-6%] -z-10 flex w-[70%] gap-3 opacity-50 lg:w-[46%] lg:opacity-100">
            <span className="miv-strip w-[46%] bg-[#a3211b]" /><span className="miv-strip w-[30%] bg-[#0f5596] [animation-delay:.12s]" /><span className="miv-strip w-[24%] bg-[#1b3a5c] [animation-delay:.24s]" />
          </div>
          <div className={`${container} grid gap-8 pb-14 pt-24 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14 lg:pb-20 lg:pt-32`}>
            <div>
              <h1 className="m-0 !font-display text-[46px] font-normal uppercase leading-[1.08] sm:text-[64px] lg:text-[min(5.6vw,84px)]">Every MIV gathering</h1>
              <p className="m-0 mt-4 max-w-[460px] text-[17px] leading-[1.6] text-[#c9d8e8]">Conferences, retreats and outreaches across the year. Register once and your events appear on your dashboard.</p>
              <div className="mt-7 grid max-w-[520px] gap-2.5 text-[#0c0d10] sm:grid-cols-[minmax(0,1fr)_200px]">
                <label className="flex h-[52px] items-center gap-2.5 bg-white px-4 focus-within:ring-2 focus-within:ring-[#6fb1e6]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4d5460" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                  <span className="sr-only">Search events</span>
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search events" className="min-w-0 flex-1 border-0 bg-transparent text-base outline-none placeholder:text-[#5b6878]" />
                </label>
                <Combobox value={when} onValueChange={setWhen} options={[{ value: 'all', label: 'All dates' }, { value: 'dated', label: 'Dates confirmed' }, { value: 'open', label: 'To be announced' }]} aria-label="Filter by date" contentClassName="miv-hub-font" className="h-[52px] bg-white px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#6fb1e6]" />
              </div>
              <p className="m-0 mt-3 text-[15px] text-[#c9d8e8]" aria-live="polite">{(() => { const total = dated.length + open.length + past.length; return `${total} event${total === 1 ? '' : 's'}${words || when !== 'all' ? ' found' : ''}`; })()}</p>
            </div>
            <PosterDeck events={deck} />
          </div>
        </section>

        <section ref={tickets} className={dated.length ? 'bg-[#dfeaf5]' : 'hidden'}>
          <div className={`${container} py-14 sm:py-20 lg:py-24`}>
            <h2 data-words className={`${sectionTitle} text-[#00203f]`}><Words text="On the calendar" /></h2>
            <ul data-rise className="m-0 mt-8 grid list-none gap-3 p-0 lg:mt-10 lg:gap-4">{dated.map((event) => <Ticket key={event.slug} event={event} />)}</ul>
          </div>
        </section>
        {open.length > 0 && <PhotoGroup heading="Dates to be announced" note="Register now and we’ll have your place ready when the date is set." events={open} className="bg-[#faf6ec]" />}
        {past.length > 0 && <PhotoGroup heading="Earlier gatherings" note="Events that have already taken place." events={past} className="bg-white" />}
        {dated.length + open.length + past.length === 0 && (
          <section className={`${container} py-20 text-center`}>
            <h2 className="m-0 text-[24px] font-semibold text-[#00203f]">No events match your search</h2>
            <p className="m-0 mt-2 text-[#4d5460]">Try a different word, or see everything.</p>
            <button type="button" onClick={() => { setQuery(''); setWhen('all'); }} className="mt-5 -skew-x-6 bg-[#c8322a] px-7 py-3.5 font-bold text-white transition-colors hover:bg-[#06142b]"><span className="block skew-x-6">Show all events</span></button>
          </section>
        )}
      </div>
      <HubFooter />
    </main>
  );
}

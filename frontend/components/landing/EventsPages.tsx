'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import RegistrationModal from '../conference/RegistrationModal';
import { fetchAccount, readSession } from '../../lib/events';
import EventPartners from './EventPartners';
import { landingFonts } from './fonts';
import { HubFooter, HubNav } from './HubChrome';
import { photoSet } from '../../lib/photos';
import { nextEventSlug, openRegistration, useHubEvents } from './hub-data';

export function EventDetailPage({ slug }: { slug: string }) {
  const events = useHubEvents();
  const index = events.findIndex((item) => item.slug === slug);
  const event = events[index];
  const [registered, setRegistered] = useState(false);
  const [showDetails, setShowDetails] = useState<boolean | null>(null);

  useEffect(() => {
    const update = () => setShowDetails(window.location.hash !== '#register');
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);

  useEffect(() => {
    if (!readSession()) return;
    void fetchAccount().then((account) => setRegistered(account.registered_events.includes(slug))).catch(() => undefined);
  }, [slug]);

  return (
    <main className="miv-hub">
      <RegistrationModal defaultEvent={slug} />
      {showDetails && event ? (
        <div className={landingFonts}>
          <HubNav registerSlug={event.registration_open ? event.slug : nextEventSlug(events)} compact />
          <section className="relative isolate overflow-hidden bg-[#06142b] text-white lg:flex lg:min-h-[min(92svh,760px)] lg:items-center">
            {event.image && (
              <div className="relative h-[62vw] max-h-[460px] lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:h-auto lg:max-h-none lg:w-[62%]">
                <img src={event.image} {...photoSet(event.image, '(min-width: 1024px) 80vw, 120vw')} alt="" fetchPriority="high" className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-[linear-gradient(0deg,#06142b,transparent_40%)] lg:bg-[linear-gradient(90deg,#06142b,rgba(6,20,43,.35)_40%,transparent),linear-gradient(0deg,rgba(6,20,43,.7),transparent_35%)]" />
              </div>
            )}
            <div className="mx-auto w-full max-w-[1440px] px-5 pb-12 pt-6 sm:px-10 lg:px-[72px] lg:pb-16 lg:pt-32">
              <div className="flex max-w-[600px] flex-col items-start">
                <Link href="/events" className="py-1 text-base font-semibold text-[#c9d8e8] underline decoration-white/30 underline-offset-[6px] hover:text-white">All events</Link>
                <p className="m-0 mt-4 font-display text-[26px] leading-[1.2] text-[#ff8d80] lg:text-[32px]">{event.date_label}</p>
                <h1 className="m-0 mt-1 !font-display text-[38px] font-normal uppercase leading-[1.1] [text-wrap:balance] sm:text-[50px] lg:text-[min(4.6vw,66px)]">{event.title}</h1>
                <p className="m-0 mt-4 max-w-[500px] text-[17px] leading-[1.6] text-[#dceaf5]">{event.summary}</p>
                {event.location && <p className="m-0 mt-2 text-base font-semibold">{event.location}</p>}
                <div className="mt-7">
                  {registered
                    ? <Link href={`/dashboard/events/${event.slug}`} className="inline-block -skew-x-6 bg-[#c8322a] px-8 py-4 font-bold text-white transition-colors duration-300 hover:bg-white hover:text-[#06142b]"><span className="block skew-x-6">You’re registered. Manage event</span></Link>
                    : event.registration_open
                    ? <button type="button" onClick={() => openRegistration({ event: event.slug })} className="-skew-x-6 bg-[#c8322a] px-8 py-4 font-bold text-white transition-colors duration-300 hover:bg-white hover:text-[#06142b]"><span className="block skew-x-6">Register for {event.short_name}</span></button>
                    : <span className="inline-block border-2 border-white/40 px-7 py-3.5 font-semibold">Registration opens soon</span>}
                </div>
              </div>
            </div>
          </section>
          <EventPartners slug={event.slug} />
        </div>
      ) : showDetails ? (
        <>
          <div className="p-2.5 sm:p-4"><HubNav registerSlug={nextEventSlug(events)} variant="solid" /></div>
          <section className="flex flex-col items-center gap-4 px-5 py-24 text-center">
            <h1 className="m-0 text-[36px] font-semibold text-[#0c0d10]">Event not found</h1>
            <p className="m-0 text-[#4d5460]">We couldn’t find that gathering. It may have moved or been renamed.</p>
            <Link href="/events" className="rounded-full bg-[#00203f] px-7 py-[15px] text-[15px] font-bold text-white">View all events</Link>
          </section>
        </>
      ) : null}
      {showDetails && <HubFooter registerSlug={event?.registration_open ? event.slug : nextEventSlug(events)} />}
    </main>
  );
}

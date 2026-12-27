'use client';

import { useEffect } from 'react';
import RegistrationModal from '../conference/RegistrationModal';
import { landingFonts } from './fonts';
import { HubFooter } from './HubChrome';
import HubGallery from './HubGallery';
import HubHero from './HubHero';
import { AboutSection, EventsSection, HostsSection, PartnerSection, ShopSection, StatsSection } from './HubSections';
import { ScrollTrigger, useSmoothScroll } from './motion';
import { nextEvent, nextEventSlug, useHubEvents } from './hub-data';
import { useSiteContent } from '../../lib/site-content';

export default function HubLanding() {
  useSmoothScroll();
  const events = useHubEvents();
  const content = useSiteContent();
  const registerSlug = nextEventSlug(events);
  const photos = [content.about.image_1, content.about.image_2].filter(Boolean);

  // Saved content and web fonts change section heights after first paint.
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    refresh();
    let active = true;
    void document.fonts?.ready.then(() => { if (active) refresh(); });
    return () => { active = false; };
  }, [events, content]);

  return (
    <main className="miv-hub">
      <RegistrationModal />
      <div className={landingFonts}>
      <HubHero registerSlug={registerSlug} next={nextEvent(events)} content={content.hero} scenes={photos} events={events} />
      <AboutSection content={content.about} image={content.hero.image} />
      <StatsSection content={content.stats} images={photos} />
      <EventsSection events={events} content={content.events} />
      <HostsSection content={content.hosts} />
      <HubGallery events={events} content={content.gallery} />
      <ShopSection content={content.shop} />
      <PartnerSection content={content.partner} />
      </div>
      <HubFooter registerSlug={registerSlug} />
    </main>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import RegistrationModal from '../conference/RegistrationModal';
import { AccountUser, EventRegistration, MivEvent, PRIMARY_EVENT_SLUG, apiRequest, clearSession, fetchAccount, fetchMyRegistrations, fetchPhotoUrl, readSession } from '../../lib/events';
import EventWorkspace, { EventTab, tabFromSlug } from './EventWorkspace';
import { OrderHistory, Profile } from './AccountPanels';
import { AccountMenu, BottomNav, EventSwitcher, Icon } from './DashboardChrome';
import NotificationBell from './NotificationBell';
import InAppShop from '../shop/InAppShop';
import { Countdown, api } from './ui';
import QRCode from '../shop/QRCode';
import { landingFonts } from '../landing/fonts';
import { dateStub } from '../landing/hub-data';
import { photoSet } from '../../lib/photos';

type Route =
  | { kind: 'home' }
  | { kind: 'events' }
  | { kind: 'event'; slug: string; tabSlug?: string }
  | { kind: 'shop'; view: 'catalog' | 'cart' | 'product'; productSlug?: string }
  | { kind: 'order-history' | 'profile' }
  | { kind: 'legacy'; tabSlug: string };

/** Old single-conference URLs now live under the IMLC workspace. */
const LEGACY_TABS: Record<string, string> = { programme: 'programme', pass: '', live: 'live', testimonials: 'testimonials', 'attending-card': 'attending-card', team: 'team', 'publicity-kit': 'publicity-kit', 'hotels-travel': 'hotels-travel' };

function parseRoute(pathname: string): Route {
  const [, , section, slug, tab] = pathname.split('/');
  if (!section) return { kind: 'home' };
  if (section === 'events' && slug) return { kind: 'event', slug, tabSlug: tab };
  if (section === 'events') return { kind: 'events' };
  // /dashboard/store is the old address of the shop.
  if (section === 'shop' || section === 'store') {
    if (!slug) return { kind: 'shop', view: 'catalog' };
    return slug === 'cart' ? { kind: 'shop', view: 'cart' } : { kind: 'shop', view: 'product', productSlug: slug };
  }
  if (section === 'order-history' || section === 'profile') return { kind: section };
  if (section in LEGACY_TABS) return { kind: 'legacy', tabSlug: LEGACY_TABS[section] };
  return { kind: 'home' };
}

const ACCOUNT_TITLES: Record<'profile' | 'order-history', string> = { profile: 'Profile', 'order-history': 'Order history' };

export default function UserDashboardFunctional() {
  const pathname = usePathname();
  const router = useRouter();
  const route = parseRoute(pathname);
  const [profile, setProfile] = useState<AccountUser | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [catalog, setCatalog] = useState<MivEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [welcome, setWelcome] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const content = useRef<HTMLDivElement>(null);

  const reload = useCallback(async () => {
    const [account, events] = await Promise.all([fetchAccount(), fetchMyRegistrations()]);
    setProfile(account);
    setRegistrations(events);
    return events;
  }, []);

  useEffect(() => {
    if (!readSession()) {
      window.location.assign('/');
      return;
    }
    void reload().catch(() => { clearSession(); window.location.assign('/'); }).finally(() => setLoading(false));
    void apiRequest<{ events: MivEvent[] }>('/events').then((data) => setCatalog(data.events)).catch(() => undefined);
  }, [reload]);

  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).get('welcome') === '1');
    content.current?.scrollTo({ top: 0 });
  }, [pathname]);

  const hasPhoto = profile?.has_photo ?? false;
  useEffect(() => { if (hasPhoto) void fetchPhotoUrl().then(setPhotoUrl); }, [hasPhoto]);

  const go = useCallback((href: string) => {
    setWelcome(false);
    router.push(href);
  }, [router]);

  const activeSlug = route.kind === 'event' ? route.slug : null;
  const activeRegistration = registrations.find((registration) => registration.event.slug === activeSlug) ?? null;

  // A registration made from the modal on this page lands on a slug we haven't loaded yet.
  useEffect(() => {
    if (loading || !activeSlug || activeRegistration) return;
    void reload().catch(() => undefined);
  }, [loading, activeSlug, activeRegistration, reload]);

  const legacyTab = route.kind === 'legacy' ? route.tabSlug : null;
  useEffect(() => {
    if (loading || legacyTab === null) return;
    const hasImlc = registrations.some((registration) => registration.event.slug === PRIMARY_EVENT_SLUG);
    router.replace(hasImlc ? `/dashboard/events/${PRIMARY_EVENT_SLUG}${legacyTab ? `/${legacyTab}` : ''}` : '/dashboard');
  }, [loading, legacyTab, registrations, router]);

  const joinable = useMemo(() => catalog.filter((event) => event.registration_open && !registrations.some((registration) => registration.event.slug === event.slug)), [catalog, registrations]);

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    clearSession();
    window.location.assign('/');
  };

  if (loading || !profile) {
    return <main className="grid h-dvh place-items-center bg-[#eef2f6]"><div className="flex flex-col items-center gap-3"><img src="/images/miv-logo.png" alt="" className="h-12 w-12 animate-pulse object-contain" /><span className="text-sm font-bold text-[#0b4779]">Loading your dashboard…</span></div></main>;
  }

  const activeTab: EventTab | null = activeRegistration ? tabFromSlug(activeRegistration.event, route.kind === 'event' ? route.tabSlug : undefined) : null;
  const firstName = profile.name.split(' ')[0];
  const initials = profile.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const title = route.kind === 'home' ? `Hello, ${firstName}` : route.kind === 'event' ? (activeRegistration?.event.short_name ?? 'Event') : route.kind === 'shop' ? (route.view === 'cart' ? 'Your cart' : 'Shop') : route.kind === 'events' ? 'Events' : route.kind === 'legacy' ? '' : ACCOUNT_TITLES[route.kind];
  const subtitle = route.kind === 'home' ? `${registrations.length} event${registrations.length === 1 ? '' : 's'} registered` : route.kind === 'event' ? activeRegistration?.event.date_label : route.kind === 'shop' ? 'Pay online, collect at the venue' : route.kind === 'events' ? 'Every MIV gathering in one place' : route.kind === 'order-history' ? 'Your shop orders and pickup codes' : 'Your details and attending-card photo';
  // Inside an event the workspace shows its own bottom bar; elsewhere the dashboard one.
  const eventNavShown = route.kind === 'event' && Boolean(activeRegistration && activeTab);

  const sideLink = (active: boolean) => `flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-base font-semibold transition ${active ? 'bg-white text-[#06142b]' : 'text-[#c9d8e8] hover:bg-white/10 hover:text-white'}`;
  const bottomItems = [
    { key: 'home', label: 'Home', icon: 'home' as const, active: route.kind === 'home', onClick: () => go('/dashboard') },
    { key: 'events', label: 'Events', icon: 'compass' as const, active: route.kind === 'events', onClick: () => go('/dashboard/events') },
    { key: 'shop', label: 'Shop', icon: 'bag' as const, active: route.kind === 'shop', onClick: () => go('/dashboard/shop') },
    { key: 'orders', label: 'Orders', icon: 'receipt' as const, active: route.kind === 'order-history', onClick: () => go('/dashboard/order-history') },
    { key: 'profile', label: 'Profile', icon: 'user' as const, active: route.kind === 'profile', onClick: () => go('/dashboard/profile') },
  ];

  return (
    <main className={`${landingFonts} flex h-dvh overflow-hidden bg-[#eef2f6] text-ink`} style={{ fontFamily: "'Barlow', var(--font-inter), system-ui, sans-serif" }}>
      <RegistrationModal />

      {/* Desktop sidebar: fixed height, never scrolls. */}
      <aside className="hidden h-full w-[264px] shrink-0 flex-col bg-[#06142b] px-4 py-6 text-white lg:flex">
        <Logo />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Dashboard navigation">
          <button type="button" onClick={() => go('/dashboard')} className={sideLink(route.kind === 'home')}><Icon name="home" />Home</button>
          {registrations.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 px-3 text-sm font-medium text-[#8fa9c4]">Current event</p>
              <EventSwitcher registrations={registrations} activeSlug={activeSlug} go={go} />
            </div>
          )}
          <button type="button" onClick={() => go('/dashboard/events')} className={`${sideLink(route.kind === 'events')} mt-2`}><Icon name="compass" />All events</button>

          <p className="mb-1 mt-6 px-3 text-sm font-medium text-[#8fa9c4]">Account</p>
          <button type="button" onClick={() => go('/dashboard/profile')} className={sideLink(route.kind === 'profile')}><Icon name="user" />Profile</button>
          <button type="button" onClick={() => go('/dashboard/shop')} className={sideLink(route.kind === 'shop')}><Icon name="bag" />Shop</button>
          <button type="button" onClick={() => go('/dashboard/order-history')} className={sideLink(route.kind === 'order-history')}><Icon name="receipt" />Order history</button>
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-lg bg-white/10 p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e2edf6] text-sm font-bold text-[#1469a9]">{photoUrl ? <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : initials}</span>
          <div className="min-w-0 flex-1"><strong className="block truncate text-sm">{profile.name}</strong><span className="block truncate text-sm text-[#c9d8e8]">{profile.role || 'Delegate'}</span></div>
          <button type="button" onClick={() => void logout()} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#c9d8e8] transition hover:bg-white hover:text-[#a82e26]" aria-label="Log out" title="Log out"><Icon name="logout" size={18} /></button>
        </div>
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col">
        {/* Top bar: fixed, never scrolls. */}
        <header className="z-30 flex shrink-0 items-center gap-3 border-b border-ink/10 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 lg:py-4">
          <a href="/" className="shrink-0 lg:hidden" aria-label="MIV home"><img src="/images/miv-logo.png" alt="MIV" className="h-9 w-9 object-contain" /></a>
          {route.kind === 'event' && registrations.length > 0 ? (
            <div className="min-w-0 flex-1 lg:hidden"><EventSwitcher registrations={registrations} activeSlug={activeSlug} go={go} compact /></div>
          ) : (
            <div className="min-w-0 flex-1 lg:hidden"><strong className="block truncate text-base leading-tight">{title}</strong>{subtitle && <span className="block truncate text-xs text-ink/65">{subtitle}</span>}</div>
          )}
          <div className="hidden min-w-0 flex-1 lg:block"><h1 className="truncate font-display text-[30px] uppercase leading-[1.2] text-[#00203f]">{title}</h1>{subtitle && <p className="truncate text-base text-ink/65">{subtitle}</p>}</div>
          {route.kind === 'home' && joinable.length > 0 && <button type="button" onClick={() => document.getElementById('join')?.scrollIntoView({ behavior: 'smooth' })} className="hidden shrink-0 rounded-lg border-2 border-ink/15 px-4 py-2 text-[15px] font-bold text-[#00203f] transition hover:border-[#00203f] sm:inline-flex">Join another event</button>}
          <NotificationBell go={go} />
          <AccountMenu name={profile.name} initials={initials} photoUrl={photoUrl} onProfile={() => go('/dashboard/profile')} onLogout={() => void logout()} />
        </header>


        {/* Only this area scrolls. */}
        <div ref={content} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <section className="w-full px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:py-8 2xl:px-10">
            {route.kind === 'home' && <MyEvents registrations={registrations} joinable={joinable} go={go} />}
            {route.kind === 'event' && activeRegistration && activeTab && <EventWorkspace registration={activeRegistration} profile={profile} tab={activeTab} welcome={welcome} go={go} onRegistrationChange={(updated) => setRegistrations((current) => current.map((item) => item.id === updated.id ? updated : item))} onPhotoSaved={() => setProfile((current) => current ? { ...current, has_photo: true } : current)} />}
            {route.kind === 'event' && activeRegistration && !activeTab && <NotFound text="That section isn’t available for this event." action={() => go(`/dashboard/events/${activeRegistration.event.slug}`)} actionLabel="Back to event" />}
            {route.kind === 'event' && !activeRegistration && <NotRegistered slug={route.slug} event={catalog.find((event) => event.slug === route.slug)} />}
            {route.kind === 'events' && <AllEvents catalog={catalog} registrations={registrations} go={go} />}
            {route.kind === 'profile' && <Profile profile={profile} onSaved={setProfile} onLogout={() => void logout()} />}
            {route.kind === 'order-history' && <OrderHistory />}
            {route.kind === 'shop' && <InAppShop view={route.view} productSlug={route.productSlug} go={go} />}
          </section>
        </div>

        {!eventNavShown && <BottomNav items={bottomItems} label="Dashboard sections" />}
      </div>
    </main>
  );
}

function openRegistration(slug: string) {
  window.dispatchEvent(new CustomEvent('open-registration-modal', { detail: { event: slug } }));
}

type Announcement = { id: number; title: string; body: string; scheduled_at: string | null; created_at: string | null };

/** Admin broadcasts, newest first. Collapsed to the latest two. */
function Announcements() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { void api('/auth/broadcasts').then((data) => setItems(data.broadcasts ?? [])).catch(() => undefined); }, []);
  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, 2);
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={sectionHeading}>Announcements</h2>
        {items.length > 2 && <button type="button" onClick={() => setExpanded((value) => !value)} className="py-1 text-[15px] font-bold text-[#0b4779] underline-offset-4 hover:underline">{expanded ? 'Show less' : `View all ${items.length}`}</button>}
      </div>
      <ul className="m-0 mt-3 list-none divide-y divide-ink/10 rounded-xl bg-white p-0">
        {shown.map((item) => (
          <li key={item.id} className="p-5">
            <span className="text-sm text-ink/65">{new Date(item.scheduled_at ?? item.created_at ?? Date.now()).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>
            <strong className="block text-lg leading-snug text-[#00203f]">{item.title}</strong>
            <p className={`mt-1 whitespace-pre-line text-base leading-[1.5] text-ink/75 ${expanded ? '' : 'line-clamp-3'}`}>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const sectionHeading = 'm-0 font-display text-[24px] uppercase leading-[1.2] text-[#00203f]';
const redButton = '-skew-x-6 bg-[#c8322a] px-7 py-3.5 text-base font-bold text-white transition-colors duration-300 hover:bg-white hover:text-[#06142b]';

const SHORTCUTS = [
  { tab: 'programme', label: 'Programme', hint: 'Sessions and times', icon: 'calendar' },
  { tab: 'live', label: 'Watch live', hint: 'Join from anywhere', icon: 'live' },
  { tab: 'attending-card', label: 'Attending card', hint: 'Add your photo and share', icon: 'badge' },
  { tab: 'team', label: 'My team', hint: 'Invite people to come', icon: 'users' },
] as const;

/** The next event as an admission ticket: what it is on the left, the code to show at the door on the stub. */
function NextTicket({ registration, go }: { registration: EventRegistration; go: (href: string) => void }) {
  const { event } = registration;
  const home = `/dashboard/events/${event.slug}`;
  const started = Boolean(event.starts_at && new Date(event.starts_at).getTime() <= Date.now());
  return (
    <section aria-label="Your next event">
      <div className="grid overflow-hidden rounded-xl bg-[#06142b] text-white md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="relative flex min-h-[330px] flex-col justify-end p-5 pt-[185px] sm:p-8 lg:min-h-[380px]">
          {event.image && <img src={event.image} {...photoSet(event.image, '(min-width: 1024px) 60vw, 100vw')} alt="" className="absolute inset-x-0 top-0 h-[210px] w-full object-cover sm:h-full" />}
          <div className="absolute inset-x-0 top-0 h-[211px] bg-[linear-gradient(0deg,#06142b,transparent_60%)] sm:hidden" />
          <div className="absolute inset-0 hidden sm:block bg-[linear-gradient(0deg,rgba(6,20,43,.97)_18%,rgba(6,20,43,.72)_55%,rgba(6,20,43,.12)_90%)]" />
          <div className="relative">
            <p className="m-0 text-lg font-semibold text-[#ffb3a9]">{event.date_label}</p>
            <h2 className="m-0 mt-1 max-w-[640px] font-display text-[30px] uppercase leading-[1.12] [text-wrap:balance] sm:text-[42px]">{event.title}</h2>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
              {started ? <p className="m-0 text-xl font-bold">Happening now</p> : event.starts_at && <Countdown startsAt={event.starts_at} compact />}
              <button type="button" onClick={() => go(home)} className={redButton}><span className="block skew-x-6">Open my event</span></button>
            </div>
          </div>
        </div>
        <button type="button" onClick={() => go(home)} aria-label={`Open your pass, ticket ${registration.ticket_code}`} className="flex items-center gap-4 border-t-2 border-dashed border-[#06142b]/40 bg-white p-5 text-left text-[#06142b] transition-colors hover:bg-[#f3f7fb] md:flex-col md:justify-center md:border-l-2 md:border-t-0 md:text-center">
          <span className="shrink-0 md:hidden"><QRCode value={registration.ticket_code} size={96} /></span>
          <span className="hidden md:block"><QRCode value={registration.ticket_code} size={180} /></span>
          <span className="min-w-0"><strong className="block truncate font-mono text-xl">{registration.ticket_code}</strong><span className="mt-1 block text-base leading-snug text-ink/70">Show this at the welcome desk</span></span>
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {SHORTCUTS.map((item) => (
          <button key={item.tab} type="button" onClick={() => go(`${home}/${item.tab}`)} className="group flex flex-col gap-3 rounded-xl bg-white p-4 text-left transition-colors duration-200 hover:bg-[#03284a] hover:text-white sm:flex-row sm:items-center">
            <Icon name={item.icon} size={26} className="shrink-0 text-[#c8322a] group-hover:text-white" />
            <span className="min-w-0"><strong className="block text-[17px] leading-tight">{item.label}</strong><span className="mt-0.5 block text-[15px] leading-snug text-ink/65 group-hover:text-white/80">{item.hint}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function MyEvents({ registrations, joinable, go }: { registrations: EventRegistration[]; joinable: MivEvent[]; go: (href: string) => void }) {
  const next = registrations
    .filter((registration) => registration.event.starts_at && new Date(registration.event.ends_at ?? registration.event.starts_at).getTime() > Date.now())
    .sort((a, b) => Date.parse(a.event.starts_at as string) - Date.parse(b.event.starts_at as string))[0];
  return (
    <div className="grid gap-8">
      {next && <NextTicket registration={next} go={go} />}

      {registrations.length === 0 && (
        <section className="relative flex min-h-[320px] items-end overflow-hidden rounded-xl bg-[#06142b] p-6 pt-[190px] text-white sm:p-10">
          <img src={emptyPhoto} {...photoSet(emptyPhoto, '(min-width: 1024px) 50vw, 100vw')} alt="" className="absolute right-0 top-0 h-[200px] w-full object-cover sm:h-full sm:w-3/5" />
          <div className="absolute inset-x-0 top-0 h-[201px] bg-[linear-gradient(0deg,#06142b,transparent_50%)] sm:inset-0 sm:h-full sm:bg-[linear-gradient(90deg,#06142b_41%,rgba(6,20,43,.25)_70%,transparent)]" />
          <div className="relative max-w-md">
            <h2 className="m-0 font-display text-[34px] uppercase leading-[1.12] sm:text-[46px]">Find your next gathering</h2>
            <p className="mb-5 mt-2 text-lg leading-[1.5] text-[#dbe6f1]">Register for an event and your ticket, programme and attending card will appear here.</p>
            <button type="button" onClick={() => go('/dashboard/events')} className={redButton}><span className="block skew-x-6">See all events</span></button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-start gap-8">
        {registrations.length > 0 && (
          <section className="min-w-0 flex-[2_1_min(100%,480px)]">
            <h2 className={sectionHeading}>My events</h2>
            <ul className="m-0 mt-3 grid list-none gap-3 p-0">{registrations.map((registration) => <EventRow key={registration.id} registration={registration} go={go} />)}</ul>
          </section>
        )}
        <div className="min-w-0 flex-[1_1_300px] empty:hidden"><Announcements /></div>
      </div>

      {joinable.length > 0 && (
        <section id="join" className="scroll-mt-4">
          <h2 className={sectionHeading}>Join another event</h2>
          <p className="m-0 mt-1 text-base text-ink/70">Your details are already saved, so registering takes a few seconds.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">{joinable.map((event) => <EventPhotoCard key={event.slug} event={event} isMine={false} go={go} />)}</div>
        </section>
      )}
    </div>
  );
}

const emptyPhoto = '/images/photos/hd/choir-1600.webp';

function EventRow({ registration, go }: { registration: EventRegistration; go: (href: string) => void }) {
  const { event } = registration;
  const date = event.starts_at ? dateStub(event) : null;
  return (
    <li className="grid grid-cols-[84px_minmax(0,1fr)] overflow-hidden rounded-xl bg-white sm:grid-cols-[112px_minmax(0,1fr)]">
      <div className="flex flex-col items-center justify-center bg-[#a3211b] px-2 py-4 text-center text-white">
        <span className={`whitespace-nowrap font-display leading-[1.1] ${date && date.days.length < 3 ? 'text-[40px]' : 'text-[27px] sm:text-[34px]'}`}>{date?.days ?? 'TBA'}</span>
        {date && <span className="text-base font-semibold">{date.month}</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
        <div className="min-w-0">
          <h3 className="m-0 text-lg font-bold leading-[1.25] text-[#00203f]">{event.title}</h3>
          <p className="m-0 mt-1 text-[15px] text-ink/70">{[event.location, registration.attendance_mode].filter(Boolean).join(', ') || 'Details coming soon'}</p>
          <p className="m-0 mt-1 text-[15px] text-ink/70">Ticket <strong className="font-mono text-ink">{registration.ticket_code}</strong></p>
        </div>
        <button type="button" onClick={() => go(`/dashboard/events/${event.slug}`)} aria-label={`Open ${event.title}`} className="w-fit shrink-0 rounded-lg bg-[#03284a] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#0b4779]">Open</button>
      </div>
    </li>
  );
}

/** An event with its photo and the one thing the person can do next: open it or register. */
function EventPhotoCard({ event, isMine, go }: { event: MivEvent; isMine: boolean; go: (href: string) => void }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl bg-white">
      <div className="relative aspect-[2/1] bg-[#06142b] sm:aspect-[16/9]">
        {event.image && <img src={event.image} {...photoSet(event.image, '(min-width: 1536px) 28vw, (min-width: 640px) 45vw, 100vw')} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
        {isMine && <span className="absolute left-0 top-4 bg-[#23653f] px-3.5 py-1 text-[15px] font-semibold text-white">Registered</span>}
      </div>
      <div className="flex flex-1 flex-col items-start p-5">
        <p className="m-0 text-base font-semibold text-[#a82e26]">{event.date_label}</p>
        <h3 className="m-0 mt-0.5 text-xl font-bold leading-[1.25] text-[#00203f] [text-wrap:balance]">{event.title}</h3>
        {(event.summary || event.location) && <p className="m-0 mt-1.5 line-clamp-2 text-base leading-[1.5] text-ink/70">{event.summary || event.location}</p>}
        <div className="mt-auto pt-4">
          {isMine
            ? <button type="button" onClick={() => go(`/dashboard/events/${event.slug}`)} aria-label={`Open ${event.title}`} className="rounded-lg bg-[#03284a] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#0b4779]">Open</button>
            : event.registration_open
              ? <button type="button" onClick={() => openRegistration(event.slug)} aria-label={`Register for ${event.title}`} className="rounded-lg bg-[#c8322a] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#a3211b]">Register</button>
              : <span className="block py-3 text-base font-semibold text-ink/65">Registration closed</span>}
        </div>
      </div>
    </article>
  );
}

/** Every published event, with what the person can do for each: open it or register. */
function AllEvents({ catalog, registrations, go }: { catalog: MivEvent[]; registrations: EventRegistration[]; go: (href: string) => void }) {
  const [filter, setFilter] = useState<'all' | 'mine' | 'open'>('all');
  const registered = new Set(registrations.map((registration) => registration.event.slug));
  const events = catalog.filter((event) => filter === 'all' || (filter === 'mine' ? registered.has(event.slug) : event.registration_open && !registered.has(event.slug)));
  const chip = (value: typeof filter, label: string) => <button type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`min-h-11 shrink-0 rounded-lg px-5 text-base font-bold transition ${filter === value ? 'bg-[#03284a] text-white' : 'bg-white text-ink/65 ring-1 ring-ink/10'}`}>{label}</button>;

  return (
    <div className="grid gap-4">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">{chip('all', 'All events')}{chip('mine', 'Registered')}{chip('open', 'Open to join')}</div>
      {catalog.length === 0 && <div className="h-40 animate-pulse rounded-xl bg-white" />}
      {catalog.length > 0 && events.length === 0 && <p className="rounded-2xl bg-white p-6 text-sm text-ink/65">No events here yet.</p>}
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">{events.map((event) => <EventPhotoCard key={event.slug} event={event} isMine={registered.has(event.slug)} go={go} />)}</div>
    </div>
  );
}

function NotRegistered({ slug, event }: { slug: string; event?: MivEvent }) {
  return <section className="max-w-2xl rounded-xl border border-ink/10 bg-white p-6 sm:p-10"><h2 className="font-display text-4xl uppercase leading-none text-[#0b2c4a]">{event ? event.title : 'Event not found'}</h2><p className="mt-4 leading-7 text-ink/60">{event ? 'You aren’t registered for this event yet.' : 'We couldn’t find this event.'}</p>{event?.registration_open && <button type="button" onClick={() => openRegistration(slug)} className="mt-7 rounded-full bg-coral px-6 py-3 text-sm font-bold text-white">Register now</button>}</section>;
}

function NotFound({ text, action, actionLabel }: { text: string; action: () => void; actionLabel: string }) {
  return <section className="max-w-2xl rounded-xl border border-ink/10 bg-white p-7 shadow-sm"><p className="text-ink/60">{text}</p><button type="button" onClick={action} className="inline-flex min-h-10 items-center justify-center mt-5 rounded-lg bg-[#03284a] px-5 py-2.5 text-[15px] font-bold text-white">{actionLabel}</button></section>;
}


function Logo() {
  return <a href="/" className="flex items-center gap-3 px-1"><img src="/images/miv-logo.png" alt="MIV" className="h-10 w-10 rounded-full object-contain" /><span className="font-display text-xl uppercase leading-none tracking-wide text-white">MIV Events</span></a>;
}

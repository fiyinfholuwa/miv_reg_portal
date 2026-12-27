'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import RegistrationModal from '../conference/RegistrationModal';
import { AccountUser, EventRegistration, MivEvent, PRIMARY_EVENT_SLUG, needsAttendanceStep, apiRequest, clearSession, fetchAccount, fetchMyRegistrations, fetchPhotoUrl, readSession } from '../../lib/events';
import EventWorkspace, { EventTab, eventTabHref, tabFromSlug } from './EventWorkspace';
import { OrderHistory, Profile } from './AccountPanels';
import { AccountMenu, BottomNav, EventSwitcher, Icon, UserAvatar } from './DashboardChrome';
import NotificationBell from './NotificationBell';
import InAppShop from '../shop/InAppShop';
import { Empty, EventThumb, api } from './ui';
import QRCode from '../shop/QRCode';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

  if (loading || !profile) return <LoadingShell />;

  const activeTab: EventTab | null = activeRegistration ? tabFromSlug(activeRegistration.event, route.kind === 'event' ? route.tabSlug : undefined) : null;
  const firstName = profile.name.split(' ')[0];
  const initials = profile.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const title = route.kind === 'home' ? 'Home' : route.kind === 'event' ? (activeRegistration?.event.short_name ?? 'Event') : route.kind === 'shop' ? (route.view === 'cart' ? 'Your cart' : 'Shop') : route.kind === 'events' ? 'Events' : route.kind === 'legacy' ? '' : ACCOUNT_TITLES[route.kind];
  // Inside an event the workspace shows its own bottom bar; elsewhere the dashboard one.
  const eventNavShown = route.kind === 'event' && Boolean(activeRegistration && activeTab);

  const bottomItems = [
    { key: 'home', label: 'Home', icon: 'home' as const, active: route.kind === 'home', onClick: () => go('/dashboard') },
    { key: 'events', label: 'Events', icon: 'compass' as const, active: route.kind === 'events', onClick: () => go('/dashboard/events') },
    { key: 'shop', label: 'Shop', icon: 'bag' as const, active: route.kind === 'shop', onClick: () => go('/dashboard/shop') },
    { key: 'orders', label: 'Orders', icon: 'receipt' as const, active: route.kind === 'order-history', onClick: () => go('/dashboard/order-history') },
    { key: 'profile', label: 'Profile', icon: 'user' as const, active: route.kind === 'profile', onClick: () => go('/dashboard/profile') },
  ];

  const sideLink = (label: string, icon: Parameters<typeof Icon>[0]['name'], href: string, active: boolean) => (
    <Button variant="ghost" onClick={() => go(href)} aria-current={active ? 'page' : undefined} className={cn('w-full justify-start gap-3 px-3 text-[15px]', active ? 'bg-[#e6ebf1] text-foreground hover:bg-[#e6ebf1]' : 'text-foreground/75')}><Icon name={icon} />{label}</Button>
  );

  return (
    <main className="flex h-dvh overflow-hidden bg-background text-foreground" data-app>
      <RegistrationModal />

      {/* Desktop sidebar: fixed height, never scrolls. */}
      <aside className="hidden h-full w-[248px] shrink-0 flex-col border-r bg-[#f7f9fb] px-3 pb-3 pt-4 lg:flex">
        <a href="/" className="flex items-center gap-2.5 px-2"><img src="/images/miv-logo.png" alt="" className="size-9 object-contain" /><span className="text-[15px] font-semibold leading-tight">The Men of<br />Issachar Vision</span></a>
        <nav className="mt-6 flex flex-col gap-1" aria-label="Dashboard navigation">
          {registrations.length > 0 && <div className="mb-3"><EventSwitcher registrations={registrations} activeSlug={activeSlug} go={go} /></div>}
          {sideLink('Home', 'home', '/dashboard', route.kind === 'home')}
          {sideLink('Events', 'compass', '/dashboard/events', route.kind === 'events')}
          {sideLink('Shop', 'bag', '/dashboard/shop', route.kind === 'shop')}
          {sideLink('Orders', 'receipt', '/dashboard/order-history', route.kind === 'order-history')}
          {sideLink('Profile', 'user', '/dashboard/profile', route.kind === 'profile')}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 border-t px-2 pt-3">
          <UserAvatar initials={initials} photoUrl={photoUrl} />
          <div className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-medium">{profile.name}</span><span className="block truncate text-[13px] text-muted-foreground">{profile.role || 'Delegate'}</span></div>
          <Button variant="ghost" size="icon" onClick={() => void logout()} aria-label="Log out" title="Log out"><Icon name="logout" /></Button>
        </div>
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col">
        {/* Top bar: fixed, never scrolls. */}
        <header className="z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background px-4 sm:px-6 lg:px-8">
          <a href="/" className="mr-1 shrink-0 lg:hidden" aria-label="MIV home"><img src="/images/miv-logo.png" alt="MIV" className="size-9 object-contain" /></a>
          {route.kind === 'event' && registrations.length > 0 && <div className="min-w-0 flex-1 lg:hidden"><EventSwitcher registrations={registrations} activeSlug={activeSlug} go={go} compact /></div>}
          <h1 className={cn('min-w-0 flex-1 truncate text-lg font-semibold', route.kind === 'event' && registrations.length > 0 && 'hidden lg:block')}>{title}</h1>
          <NotificationBell go={go} />
          <AccountMenu name={profile.name} email={profile.email} initials={initials} photoUrl={photoUrl} onProfile={() => go('/dashboard/profile')} onLogout={() => void logout()} />
        </header>

        {/* Only this area scrolls. */}
        <div ref={content} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <section className="mx-auto w-full max-w-[1240px] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-8 lg:py-8">
            {route.kind === 'home' && <Home firstName={firstName} hasPhoto={hasPhoto} registrations={registrations} joinable={joinable} go={go} />}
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


function LoadingShell() {
  return (
    <main className="flex h-dvh bg-background" aria-busy="true" aria-label="Loading your dashboard">
      <div className="hidden w-[248px] shrink-0 flex-col gap-3 border-r bg-[#f7f9fb] p-4 lg:flex"><Skeleton className="h-9 w-36" />{[0, 1, 2, 3, 4].map((row) => <Skeleton key={row} className="h-9" />)}</div>
      <div className="flex flex-1 flex-col"><div className="h-16 border-b" /><div className="mx-auto grid w-full max-w-[1240px] gap-6 p-4 sm:p-8"><Skeleton className="h-9 w-56" /><Skeleton className="h-64" /><Skeleton className="h-40" /></div></div>
    </main>
  );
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
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 p-5 pb-2">
        <CardTitle>Announcements</CardTitle>
        {items.length > 2 && <Button variant="link" className="h-auto p-0" onClick={() => setExpanded((value) => !value)}>{expanded ? 'Show less' : `View all ${items.length}`}</Button>}
      </CardHeader>
      <CardContent className="p-5 pt-0">
        <ul className="m-0 list-none divide-y p-0">
          {shown.map((item) => (
            <li key={item.id} className="py-4 last:pb-0">
              <div className="flex items-baseline justify-between gap-3"><span className="font-medium">{item.title}</span><time className="shrink-0 text-sm text-muted-foreground">{new Date(item.scheduled_at ?? item.created_at ?? Date.now()).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</time></div>
              <p className={cn('mt-1 whitespace-pre-line text-[15px] leading-6 text-muted-foreground', !expanded && 'line-clamp-3')}>{item.body}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** "in 22 days", "tomorrow", "happening now". */
function when(event: MivEvent) {
  const days = Math.ceil((Date.parse(event.starts_at as string) - Date.now()) / 86_400_000);
  if (days <= 0) return 'is happening now';
  return days === 1 ? 'starts tomorrow' : `starts in ${days} days`;
}

/** Next event with the code to show at the door. */
function NextEvent({ registration, go }: { registration: EventRegistration; go: (href: string) => void }) {
  const { event } = registration;
  return (
    <Card className="overflow-hidden">
      <div className="grid md:grid-cols-[minmax(0,1fr)_232px]">
        <div className="flex flex-col p-5 sm:p-6">
          <div className="flex gap-4">
            <EventThumb image={event.image} className="size-16 sm:h-24 sm:w-32" />
            <div className="min-w-0">
              <p className="text-[15px] text-muted-foreground">Your next event</p>
              <h2 className="mt-0.5 text-xl font-semibold leading-snug sm:text-2xl sm:leading-snug">{event.title}</h2>
            </div>
          </div>
          <dl className="mb-6 mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {[['Date', event.date_label], ['Venue', event.location || 'To be announced'], ['Attending', registration.attendance_mode || 'Not chosen yet']].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="m-0 text-[15px] font-medium leading-snug">{value}</dd></div>)}
          </dl>
          <div className="mt-auto flex flex-wrap gap-2">
            <Button onClick={() => go(eventTabHref(event, 'pass'))}>Open event</Button>
            <Button variant="outline" onClick={() => go(eventTabHref(event, 'programme'))}>Programme</Button>
            <Button variant="outline" onClick={() => go(eventTabHref(event, 'live'))}>Watch live</Button>
          </div>
        </div>
        <div className="flex items-center gap-4 border-t bg-[#f7f9fb] p-5 md:flex-col md:justify-center md:gap-3 md:border-l md:border-t-0 md:text-center">
          <div className="shrink-0 rounded-md border bg-white p-1"><QRCode value={registration.ticket_code} size={132} /></div>
          <div className="min-w-0"><p className="font-mono text-[17px] font-semibold">{registration.ticket_code}</p><p className="text-sm text-muted-foreground">Show this at the welcome desk</p></div>
        </div>
      </div>
    </Card>
  );
}

/** What is still left to do before the event. Goes away once everything is done. */
function GetReady({ registration, hasPhoto, go }: { registration: EventRegistration; hasPhoto: boolean; go: (href: string) => void }) {
  const { event } = registration;
  const tasks: { label: string; hint: string; done: boolean; tab: EventTab }[] = [
    ...(needsAttendanceStep(event) ? [{ label: 'Confirm how you’re attending', hint: 'Choose onsite or online, and your days', done: Boolean(registration.attendance_mode || registration.attendance_days.length), tab: 'pass' as const }] : []),
    { label: 'Make your attending card', hint: 'Add a photo and share it with friends', done: hasPhoto, tab: 'attending-card' },
    { label: 'Join your team', hint: 'Enter the code from your team leader', done: Boolean(registration.team), tab: 'team' },
  ];
  const left = tasks.filter((task) => !task.done).length;
  if (left === 0) return null;
  return (
    <Card>
      <CardHeader className="p-5 pb-2"><CardTitle>Get ready for {event.short_name}</CardTitle></CardHeader>
      <CardContent className="p-2 pt-0">
        <ul className="m-0 list-none p-0">
          {tasks.map((task) => (
            <li key={task.label}>
              <button type="button" onClick={() => go(eventTabHref(event, task.tab))} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-accent">
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border', task.done ? 'border-transparent bg-[#1f6b3b] text-white' : 'border-input')}>{task.done && <Icon name="check" size={14} />}</span>
                <span className="min-w-0 flex-1"><span className={cn('block text-[15px] font-medium leading-snug', task.done && 'text-muted-foreground line-through')}>{task.label}<span className="sr-only">{task.done ? ', done' : ', to do'}</span></span>{!task.done && <span className="block text-sm text-muted-foreground">{task.hint}</span>}</span>
                <Icon name="chevron" size={16} className="shrink-0 -rotate-90 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Home({ firstName, hasPhoto, registrations, joinable, go }: { firstName: string; hasPhoto: boolean; registrations: EventRegistration[]; joinable: MivEvent[]; go: (href: string) => void }) {
  const next = registrations
    .filter((registration) => registration.event.starts_at && new Date(registration.event.ends_at ?? registration.event.starts_at).getTime() > Date.now())
    .sort((a, b) => Date.parse(a.event.starts_at as string) - Date.parse(b.event.starts_at as string))[0];
  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.01em]">Hello, {firstName}</h2>
        <p className="mt-1 text-base text-muted-foreground">{next ? `${next.event.short_name} ${when(next.event)}.` : registrations.length ? 'None of your events has a date coming up yet.' : 'You haven’t registered for an event yet.'}</p>
      </div>
      {/* The side column drops below on narrower screens. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6">
          {next && <NextEvent registration={next} go={go} />}
          {(registrations.length > 1 || (registrations.length === 1 && !next)) && <MyEventsTable registrations={registrations} go={go} />}
          {joinable.length > 0 && (
            <Card id="join">
              <CardHeader className="flex-row items-center justify-between space-y-0 p-5 pb-2"><CardTitle>Open for registration</CardTitle><Button variant="link" className="h-auto p-0" onClick={() => go('/dashboard/events')}>All events</Button></CardHeader>
              <CardContent className="p-5 pt-0"><ul className="m-0 list-none divide-y p-0">{joinable.slice(0, 5).map((event) => <EventItem key={event.slug} event={event} isMine={false} go={go} />)}</ul></CardContent>
            </Card>
          )}
        </div>
        <div className="grid min-w-0 gap-6 empty:hidden">
          {next && <GetReady registration={next} hasPhoto={hasPhoto} go={go} />}
          <Announcements />
        </div>
      </div>
    </div>
  );
}

function MyEventsTable({ registrations, go }: { registrations: EventRegistration[]; go: (href: string) => void }) {
  return (
    <Card>
      <CardHeader className="p-5 pb-2"><CardTitle>Your events</CardTitle></CardHeader>
      <CardContent className="p-2 pt-0">
        <Table className="text-[15px]">
          <TableHeader className="hidden md:table-header-group"><TableRow><TableHead className="px-3">Event</TableHead><TableHead>Date</TableHead><TableHead>Ticket</TableHead><TableHead><span className="sr-only">Action</span></TableHead></TableRow></TableHeader>
          <TableBody>
            {registrations.map(({ id, event, ticket_code, attendance_mode }) => (
              <TableRow key={id}>
                <TableCell className="px-3 py-3"><span className="flex items-center gap-3"><EventThumb image={event.image} className="size-10" /><span className="min-w-0"><span className="block font-medium leading-snug">{event.title}</span><span className="block text-sm text-muted-foreground md:hidden">{event.date_label}</span><span className="hidden text-sm text-muted-foreground md:block">{attendance_mode || 'Attendance not chosen yet'}</span></span></span></TableCell>
                <TableCell className="hidden whitespace-nowrap md:table-cell">{event.date_label}</TableCell>
                <TableCell className="hidden whitespace-nowrap font-mono text-sm md:table-cell">{ticket_code}</TableCell>
                <TableCell className="px-3 text-right"><Button variant="outline" size="sm" onClick={() => go(`/dashboard/events/${event.slug}`)} aria-label={`Open ${event.title}`}>Open</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** One event in a list, with the one thing the person can do next: open it or register. */
function EventItem({ event, isMine, large = false, go }: { event: MivEvent; isMine: boolean; large?: boolean; go: (href: string) => void }) {
  return (
    <li className="flex items-center gap-4 py-4">
      <EventThumb image={event.image} className={large ? 'size-16 sm:h-[84px] sm:w-[126px]' : 'size-12'} />
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-medium leading-snug sm:text-base">{event.title}</h3>
        <p className="text-sm leading-6 text-muted-foreground">{event.date_label}{large && event.location && <span className="hidden sm:inline">, {event.location}</span>}</p>
        {large && event.summary && <p className="hidden text-[15px] leading-6 text-muted-foreground lg:block">{event.summary}</p>}
        {isMine && <Badge variant="success" className="mt-1">Registered</Badge>}
      </div>
      {isMine
        ? <Button variant="outline" size="sm" onClick={() => go(`/dashboard/events/${event.slug}`)} aria-label={`Open ${event.title}`}>Open</Button>
        : event.registration_open
          ? <Button size="sm" onClick={() => openRegistration(event.slug)} aria-label={`Register for ${event.title}`}>Register</Button>
          : <span className="shrink-0 text-sm text-muted-foreground">Closed</span>}
    </li>
  );
}

/** Every published event. */
function AllEvents({ catalog, registrations, go }: { catalog: MivEvent[]; registrations: EventRegistration[]; go: (href: string) => void }) {
  const [filter, setFilter] = useState('all');
  const registered = new Set(registrations.map((registration) => registration.event.slug));
  const events = catalog.filter((event) => filter === 'all' || (filter === 'mine' ? registered.has(event.slug) : event.registration_open && !registered.has(event.slug)));
  return (
    <div className="grid gap-4">
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList className="h-11"><TabsTrigger value="all" className="h-9 px-4">All</TabsTrigger><TabsTrigger value="mine" className="h-9 px-4">Registered</TabsTrigger><TabsTrigger value="open" className="h-9 px-4">Open to join</TabsTrigger></TabsList>
      </Tabs>
      {catalog.length === 0 && <Skeleton className="h-64" />}
      {catalog.length > 0 && events.length === 0 && <Empty title="No events here yet" text={filter === 'mine' ? 'Events you register for will show here.' : 'New events will show here when registration opens.'} />}
      {events.length > 0 && <Card><ul className="m-0 list-none divide-y px-5 py-1">{events.map((event) => <EventItem key={event.slug} event={event} isMine={registered.has(event.slug)} large go={go} />)}</ul></Card>}
    </div>
  );
}

function NotRegistered({ slug, event }: { slug: string; event?: MivEvent }) {
  return <Empty title={event ? event.title : 'Event not found'} text={event ? 'You aren’t registered for this event yet.' : 'We couldn’t find this event.'}>{event?.registration_open && <Button onClick={() => openRegistration(slug)}>Register</Button>}</Empty>;
}

function NotFound({ text, action, actionLabel }: { text: string; action: () => void; actionLabel: string }) {
  return <Empty title="Not available" text={text}><Button onClick={action}>{actionLabel}</Button></Empty>;
}

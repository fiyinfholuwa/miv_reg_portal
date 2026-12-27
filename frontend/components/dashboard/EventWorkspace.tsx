'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import AttendingCardStudio from '../attending/AttendingCardStudio';
import { AccountUser, EventRegistration, Hotel, MivEvent, eventPageUrl, needsAttendanceStep, registerForEvent } from '../../lib/events';
import { SessionState, dayLabel, defaultDayIndex, formatTime, lagosNow, sessionStart, sessionStates } from '../../lib/programme';
import QRCode from '../shop/QRCode';
import { photoSet } from '../../lib/photos';
import { Countdown, Empty, EventThumb, Field, api, choice } from './ui';
import { errorMessage, toast } from '../../lib/toast';
import { BottomNav, Icon } from './DashboardChrome';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Sheet, SheetCloseButton, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { confirmAction } from '../../lib/confirm';

export type EventTab = 'pass' | 'programme' | 'live' | 'attending-card' | 'team' | 'publicity-kit' | 'testimonials' | 'hotels-travel';

type IconName = Parameters<typeof Icon>[0]['name'];

const TABS: { tab: EventTab; label: string; icon: IconName; description: string; slug: string }[] = [
  { tab: 'pass', label: 'My pass', icon: 'ticket', description: 'Ticket to show at the desk', slug: '' },
  { tab: 'programme', label: 'Programme', icon: 'list', description: 'Sessions and times', slug: 'programme' },
  { tab: 'live', label: 'Live', icon: 'play', description: 'Watch online', slug: 'live' },
  { tab: 'attending-card', label: 'Attending card', icon: 'badge', description: 'Your photo card to share', slug: 'attending-card' },
  { tab: 'team', label: 'My team', icon: 'users', description: 'Invite people with your code', slug: 'team' },
  { tab: 'publicity-kit', label: 'Publicity kit', icon: 'megaphone', description: 'Flyers and captions', slug: 'publicity-kit' },
  { tab: 'testimonials', label: 'Testimonials', icon: 'heart', description: 'Share what God did', slug: 'testimonials' },
  { tab: 'hotels-travel', label: 'Hotels & travel', icon: 'bed', description: 'Places to stay nearby', slug: 'hotels-travel' },
];

/** Shown directly in the phone bottom bar (after Home); the rest sit behind "More". */
const PRIMARY_TABS: EventTab[] = ['programme', 'pass', 'live'];
const BOTTOM_LABELS: Partial<Record<EventTab, string>> = { pass: 'Pass', programme: 'Programme', live: 'Live' };
const BOTTOM_ICONS: Partial<Record<EventTab, IconName>> = { pass: 'qr', programme: 'calendar', live: 'live' };

export function eventTabs(event: MivEvent) {
  return TABS.filter((item) => item.tab !== 'hotels-travel' || event.offers_accommodation);
}

export function tabFromSlug(event: MivEvent, slug: string | undefined): EventTab | null {
  const match = eventTabs(event).find((item) => item.slug === (slug ?? ''));
  return match ? match.tab : null;
}

export function eventTabHref(event: MivEvent, tab: EventTab) {
  const slug = TABS.find((item) => item.tab === tab)?.slug ?? '';
  return `/dashboard/events/${event.slug}${slug ? `/${slug}` : ''}`;
}

type Props = {
  registration: EventRegistration;
  profile: AccountUser;
  tab: EventTab;
  welcome: boolean;
  go: (href: string) => void;
  onRegistrationChange: (registration: EventRegistration) => void;
  onPhotoSaved: () => void;
};

export default function EventWorkspace({ registration, profile, tab, welcome, go, onRegistrationChange, onPhotoSaved }: Props) {
  const { event } = registration;

  useEffect(() => {
    if (welcome) toast.success(`Add your photo to your attending card and share it.`, { title: `You’re registered for ${event.short_name}` });
  }, [welcome, event.short_name]);

  return (
    <Tabs value={tab} onValueChange={(next) => go(eventTabHref(event, next as EventTab))} activationMode="manual">
      <header className="flex items-center gap-4">
        <EventThumb image={event.image} className="size-16 sm:h-20 sm:w-28" />
        <div className="min-w-0">
          <h2 className="text-xl font-semibold leading-snug tracking-[-0.01em] sm:text-[26px]">{event.title}</h2>
          <p className="mt-0.5 text-[15px] text-muted-foreground">{[event.date_label, registration.attendance_mode, daysLabel(registration)].filter(Boolean).join(', ')}</p>
        </div>
      </header>

      <SectionNav event={event} tab={tab} go={go} />

      <TabsContent value={tab} className="mt-6">
        {tab === 'pass' && <PassPanel registration={registration} profile={profile} onRegistrationChange={onRegistrationChange} />}
        {tab === 'programme' && <ProgrammePanel event={event} />}
        {tab === 'live' && <LivePanel event={event} />}
        {tab === 'attending-card' && <Card><CardHeader><CardTitle>I will be attending</CardTitle><CardDescription>Add your photo, then share the card with friends.</CardDescription></CardHeader><CardContent><AttendingCardStudio event={event} name={profile.name} hasSavedPhoto={profile.has_photo} onPhotoSaved={onPhotoSaved} /></CardContent></Card>}
        {tab === 'team' && <TeamPanel registration={registration} onChange={onRegistrationChange} />}
        {tab === 'publicity-kit' && <PublicityPanel event={event} go={go} />}
        {tab === 'testimonials' && <TestimonialsPanel event={event} />}
        {tab === 'hotels-travel' && <HotelsPanel event={event} />}
      </TabsContent>
    </Tabs>
  );
}

/** "All days", "1 day" or "3 days" instead of listing every chosen day. */
function daysLabel(registration: EventRegistration) {
  const chosen = registration.attendance_days.length;
  if (!chosen) return null;
  const offered = registration.event.day_options.length;
  return offered > 1 && chosen >= offered ? 'All days' : `${chosen} day${chosen === 1 ? '' : 's'}`;
}

/**
 * Event section navigation. Desktop shows every section in one row; phones
 * keep the event navigation at the bottom and use "More" for the remaining
 * sections.
 */
function SectionNav({ event, tab, go }: { event: MivEvent; tab: EventTab; go: (href: string) => void }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const sections = eventTabs(event);
  const primary = PRIMARY_TABS.map((key) => sections.find((item) => item.tab === key)).filter((item): item is (typeof sections)[number] => Boolean(item));
  const extra = sections.filter((item) => !PRIMARY_TABS.includes(item.tab));
  const activeExtra = extra.find((item) => item.tab === tab);

  const open = (next: EventTab) => { setSheetOpen(false); go(eventTabHref(event, next)); };

  return (
    <>
      {/* Desktop: every section in one row */}
      <TabsList className="sticky top-0 z-20 mt-6 hidden h-auto w-full justify-start gap-1 rounded-none border-b bg-background p-0 lg:flex" aria-label={`${event.short_name} sections`}>
        {sections.map((item) => <TabsTrigger key={item.tab} value={item.tab} className="-mb-px rounded-none border-b-2 border-transparent px-3 pb-3 pt-3 text-[15px] data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none">{item.label}</TabsTrigger>)}
      </TabsList>

      {/* Phones and tablets: bottom bar */}
      <BottomNav
        label={`${event.short_name} sections`}
        items={[
          { key: 'home', label: 'Home', icon: 'home', active: false, onClick: () => go('/dashboard') },
          ...primary.map((item) => ({ key: item.tab, label: BOTTOM_LABELS[item.tab] ?? item.label, icon: BOTTOM_ICONS[item.tab] ?? item.icon, active: tab === item.tab, onClick: () => open(item.tab) })),
          ...(extra.length ? [{ key: 'more', label: activeExtra ? activeExtra.label : 'More', icon: activeExtra ? activeExtra.icon : 'grid' as IconName, active: Boolean(activeExtra) || sheetOpen, onClick: () => setSheetOpen(true) }] : []),
        ]}
      />
      {/* Phones: show which section is open, since the header scrolls away */}
      <div className="mt-6 flex items-center justify-between lg:hidden">
        <h2 className="text-lg font-semibold">{sections.find((item) => item.tab === tab)?.label}</h2>
        {extra.length > 0 && <Button variant="outline" size="sm" onClick={() => setSheetOpen(true)}>All sections</Button>}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-4 lg:hidden">
            <div className="flex items-center justify-between gap-3">
              <div><SheetTitle className="text-lg font-semibold">{event.short_name}</SheetTitle><p className="text-sm text-muted-foreground">Everything for this event</p></div>
              <SheetCloseButton />
            </div>
            <ul className="m-0 mt-3 list-none p-0">
              {sections.map((item) => (
                <li key={item.tab}>
                  <Button variant="ghost" onClick={() => open(item.tab)} aria-current={item.tab === tab ? 'page' : undefined} className={cn('h-auto w-full justify-start gap-3 px-3 py-3 text-left', item.tab === tab && 'bg-secondary')}>
                    <Icon name={item.icon} />
                    <span><span className="block text-base leading-tight">{item.label}</span><span className="block text-sm font-normal text-muted-foreground">{item.description}</span></span>
                  </Button>
                </li>
              ))}
            </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}

function PassPanel({ registration, profile, onRegistrationChange }: { registration: EventRegistration; profile: AccountUser; onRegistrationChange: (registration: EventRegistration) => void }) {
  const { event } = registration;
  const upcoming = event.starts_at && new Date(event.starts_at).getTime() > Date.now();
  const addToCalendar = () => {
    if (!event.starts_at) return;
    const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = event.ends_at ?? new Date(new Date(event.starts_at).getTime() + 3 * 3600 * 1000).toISOString();
    const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates: `${stamp(event.starts_at)}/${stamp(end)}`, location: event.location ?? '' });
    window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, '_blank', 'noopener');
  };

  const details = [['Name', profile.name], ['Attending as', profile.role || 'Delegate'], ['Mode', registration.attendance_mode || 'Not chosen yet'], ['Venue', event.location || 'To be announced']];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <Card>
        <CardHeader className="pb-4"><CardTitle>Your pass</CardTitle><CardDescription>Show this code at the welcome desk.</CardDescription></CardHeader>
        <CardContent>
          <div className="rounded-lg border p-4 text-center">
            <QRCode value={registration.ticket_code} size={220} />
            <p className="mt-2 font-mono text-xl font-semibold">{registration.ticket_code}</p>
          </div>
          <dl className="mb-0 mt-5 grid gap-3">{details.map(([label, value]) => <div key={label} className="flex justify-between gap-6 text-[15px]"><dt className="shrink-0 text-muted-foreground">{label}</dt><dd className="m-0 text-right font-medium">{value}</dd></div>)}</dl>
        </CardContent>
      </Card>
      <div className="grid gap-6">
        {upcoming && event.starts_at && (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-5 p-6">
              <div><h2 className="mb-2 font-semibold leading-none tracking-tight">Starts in</h2><Countdown startsAt={event.starts_at} /></div>
              <Button variant="outline" onClick={addToCalendar}><Icon name="calendar" />Add to calendar</Button>
            </CardContent>
          </Card>
        )}
        {needsAttendanceStep(event) && <AttendanceForm registration={registration} onSaved={onRegistrationChange} />}
      </div>
    </div>
  );
}

function AttendanceForm({ registration, onSaved }: { registration: EventRegistration; onSaved: (registration: EventRegistration) => void }) {
  const { event } = registration;
  const [mode, setMode] = useState(registration.attendance_mode ?? event.attendance_options[0] ?? '');
  const [days, setDays] = useState<string[]>(registration.attendance_days.length ? registration.attendance_days : event.day_options);
  const [accommodation, setAccommodation] = useState(registration.needs_accommodation);
  const [accommodationType, setAccommodationType] = useState<'free' | 'paid' | null>(registration.accommodation_type ?? null);
  const [isMember, setIsMember] = useState<boolean | null>(registration.is_miv_member ?? null);
  const [saving, setSaving] = useState(false);
  const wantsRoom = event.offers_accommodation && accommodation && !/online/i.test(mode);

  const save = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (wantsRoom && !accommodationType) { toast.error('Choose free or paid accommodation.'); return; }
    setSaving(true);
    try {
      const result = await registerForEvent(event.slug, { attendance_mode: mode || null, attendance_days: event.day_options.length ? days : undefined, needs_accommodation: wantsRoom, accommodation_type: wantsRoom ? accommodationType : null, ...(isMember === null ? {} : { is_miv_member: isMember }) });
      onSaved(result.registration);
      toast.success('Your attendance was updated.');
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle>Your attendance</CardTitle><CardDescription>Change this any time before the event.</CardDescription></CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-6">
          {event.attendance_options.length > 1 && (
            <div className="grid gap-2">
              <Label id="attend-mode">How will you attend?</Label>
              <ToggleGroup type="single" variant="outline" value={mode} onValueChange={(next) => { if (next) setMode(next); }} aria-labelledby="attend-mode" className="flex-wrap justify-start gap-2">{event.attendance_options.map((option) => <ToggleGroupItem key={option} value={option} className={choice}>{option}</ToggleGroupItem>)}</ToggleGroup>
            </div>
          )}
          {event.day_options.length > 0 && (
            <div className="grid gap-2">
              <Label id="attend-days">Which days?</Label>
              <ToggleGroup type="multiple" variant="outline" value={days} onValueChange={setDays} aria-labelledby="attend-days" className="flex-wrap justify-start gap-2">{event.day_options.map((day) => <ToggleGroupItem key={day} value={day} className={choice}>{day}</ToggleGroupItem>)}</ToggleGroup>
            </div>
          )}
          {event.offers_accommodation && !/online/i.test(mode) && (
            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-4"><Label htmlFor="attend-room" className="leading-snug">I need accommodation</Label><Switch id="attend-room" checked={accommodation} onCheckedChange={setAccommodation} /></div>
              {wantsRoom && <ToggleGroup type="single" variant="outline" value={accommodationType ?? ''} onValueChange={(next) => { if (next) setAccommodationType(next as 'free' | 'paid'); }} aria-label="Accommodation type" className="flex-wrap justify-start gap-2"><ToggleGroupItem value="free" className={choice}>Free, shared hostel</ToggleGroupItem><ToggleGroupItem value="paid" className={choice}>Paid, hotel</ToggleGroupItem></ToggleGroup>}
            </div>
          )}
          <div className="flex items-center justify-between gap-4"><Label htmlFor="attend-member" className="leading-snug">I’m an MIV member</Label><Switch id="attend-member" checked={isMember === true} onCheckedChange={setIsMember} /></div>
          <Button type="submit" disabled={saving} className="justify-self-start">{saving ? 'Saving…' : 'Save changes'}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ProgrammePanel({ event }: { event: MivEvent }) {
  const programme = event.programme;
  const [now, setNow] = useState(() => lagosNow());
  const [dayIndex, setDayIndex] = useState(() => defaultDayIndex(programme));

  // Re-evaluate "now" every minute so the highlight moves through the day.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(lagosNow()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (programme.length === 0) return <Empty title="Programme coming soon" text={`The ${event.short_name} programme will be published here closer to the date.`} />;

  const day = programme[Math.min(dayIndex, programme.length - 1)];
  const states = sessionStates(day, now);

  return (
    <Tabs value={String(Math.min(dayIndex, programme.length - 1))} onValueChange={(next) => setDayIndex(Number(next))}>
      <TabsList className="no-scrollbar h-auto max-w-full justify-start overflow-x-auto" aria-label="Programme days">
        {programme.map((item, index) => <TabsTrigger key={`${item.date}-${item.day}`} value={String(index)} className="h-9 px-4">{dayLabel(item)}{item.date === now.date && <Badge className="ml-2">Today</Badge>}</TabsTrigger>)}
      </TabsList>
      <TabsContent value={String(Math.min(dayIndex, programme.length - 1))} className="mt-4">
        {day.sessions.length === 0 ? <Empty title="No sessions yet" text="Sessions for this day will be announced soon." /> : (
          <Card>
            <ol className="m-0 list-none divide-y p-0">
              {day.sessions.map((session, index) => {
                const state: SessionState = states[index];
                return (
                  <li key={`${sessionStart(session)}-${session.title}`} className={cn('grid gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-baseline', state === 'now' && 'bg-accent', state === 'past' && 'text-muted-foreground')}>
                    <span className="text-[15px] tabular-nums text-muted-foreground">{formatTime(sessionStart(session))}{session.end && ` – ${formatTime(session.end)}`}</span>
                    <span><span className="block text-base font-medium leading-snug">{session.title}</span>{session.detail && <span className="block text-[15px] text-muted-foreground">{session.detail}</span>}</span>
                    {state === 'now' && <Badge variant="destructive" className="w-fit">Happening now</Badge>}
                    {state === 'next' && <Badge variant="secondary" className="w-fit">Up next</Badge>}
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** YouTube video id from watch, youtu.be, live, embed or shorts links. */
function youtubeId(url: string | null) {
  return url?.match(/(?:youtu\.be\/|[?&]v=|\/live\/|\/embed\/|\/shorts\/)([\w-]{11})/)?.[1] ?? null;
}

function LivePanel({ event }: { event: MivEvent }) {
  const videoId = youtubeId(event.stream_url);
  const title = event.stream_title || `${event.short_name} livestream`;

  if (!event.stream_url) {
    return (
      <Card>
        <CardContent className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">
          <div className="aspect-video overflow-hidden rounded-md bg-muted">{event.image && <img src={event.image} {...photoSet(event.image, '(min-width: 1024px) 60vw, 100vw')} alt="" className="size-full object-cover" />}</div>
          <div><Badge variant="secondary">Not live yet</Badge><h2 className="mt-3 text-xl font-semibold">The stream will appear here</h2><p className="mt-1 text-[15px] leading-6 text-muted-foreground">Come back when {event.short_name} starts and watch right from your dashboard.</p>{event.starts_at && new Date(event.starts_at).getTime() > Date.now() && <div className="mt-5"><Countdown startsAt={event.starts_at} /></div>}</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 p-5">
        <div className="flex min-w-0 items-center gap-3">{event.stream_live ? <Badge variant="destructive">Live</Badge> : <Badge variant="secondary">Replay</Badge>}<CardTitle className="truncate leading-normal">{title}</CardTitle></div>
        <Button variant="outline" size="sm" asChild><a href={event.stream_url} target="_blank" rel="noreferrer">Open on {videoId ? 'YouTube' : 'stream site'}<Icon name="external" /></a></Button>
      </CardHeader>
      <CardContent className="p-5 pt-0">
        {videoId
          ? <div className="aspect-video overflow-hidden rounded-md bg-black"><iframe className="size-full" src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1${event.stream_live ? '&autoplay=1&mute=1' : ''}`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
          : <a href={event.stream_url} target="_blank" rel="noreferrer" className="grid aspect-video place-items-center rounded-md bg-primary font-medium text-primary-foreground">Watch the stream</a>}
      </CardContent>
    </Card>
  );
}

function TeamPanel({ registration, onChange }: { registration: EventRegistration; onChange: (registration: EventRegistration) => void }) {
  const { event, team } = registration;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const join = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    try {
      const data = await api(`/auth/events/${event.slug}/team`, { method: 'POST', body: JSON.stringify({ code: code.trim() }) });
      onChange({ ...registration, team: data.team });
      setCode('');
      toast.success(data.message);
    } catch (error) { toast.error(errorMessage(error, 'Could not join that team.')); } finally { setBusy(false); }
  };
  const leave = async () => {
    if (!team || !(await confirmAction({ title: `Leave ${team.name}?`, action: 'Leave team' }))) return;
    setBusy(true);
    try { const data = await api(`/auth/events/${event.slug}/team`, { method: 'DELETE' }); onChange({ ...registration, team: null }); toast.info(data.message); } catch (error) { toast.error(errorMessage(error, 'Could not leave the team.')); } finally { setBusy(false); }
  };
  const share = async () => {
    if (!team) return;
    const text = `Join our ${team.name} team for ${event.short_name}. Register, then enter team code ${team.code} under My team.`;
    try { await navigator.clipboard.writeText(text); toast.success('Invite copied. Paste it in your group chat.'); } catch { toast.error('Copy is blocked in this browser.'); }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      {team ? (
        <Card>
          <CardHeader><CardTitle className="text-xl">{team.name}</CardTitle><CardDescription>{team.members_count} member{team.members_count === 1 ? '' : 's'}{team.leader ? `, led by ${team.leader}` : ''}</CardDescription></CardHeader>
          <CardContent className="grid gap-5">
            {team.notes && <p className="whitespace-pre-line rounded-md bg-muted p-4 text-[15px] leading-6">{team.notes}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-4">
              <div><span className="block text-sm text-muted-foreground">Team code</span><strong className="font-mono text-xl font-semibold">{team.code}</strong></div>
              <Button variant="outline" onClick={() => void share()}>Copy invite</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {team.leader_phone && <Button asChild><a href={`https://wa.me/${team.leader_phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer">Message team leader</a></Button>}
              <Button variant="ghost" onClick={() => void leave()} disabled={busy} className="text-destructive hover:text-destructive">Leave team</Button>
            </div>
          </CardContent>
        </Card>
      ) : <Empty title="You’re not in a team yet" text={`Teams keep church and ministry delegates together at ${event.short_name}. Ask your team leader for the team code, or the committee will assign you.`} />}
      <Card>
        <CardHeader><CardTitle>{team ? 'Switch team' : 'Join a team'}</CardTitle><CardDescription>Enter the code your team leader shared.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={join} className="grid gap-3">
            <Input value={code} onChange={(changeEvent) => setCode(changeEvent.target.value.toUpperCase())} className="font-mono" placeholder="IMLC-T1234" aria-label="Team code" />
            <Button type="submit" disabled={busy || !code.trim()}>{busy ? 'Joining…' : 'Join team'}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function PublicityPanel({ event, go }: { event: MivEvent; go: (href: string) => void }) {
  const assets = event.publicity.assets;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = assets[selectedIndex];
  const caption = event.publicity.caption;

  const copy = async () => {
    try { await navigator.clipboard.writeText(caption); toast.success('Caption copied.'); } catch { toast.error('Copy is blocked in this browser.'); }
  };

  // Cross-origin images ignore the download attribute, so fetch them first.
  const download = async () => {
    if (!selected) return;
    try {
      const response = await fetch(selected.image);
      if (!response.ok) throw new Error('Could not fetch the publicity image.');
      const blob = await response.blob();
      const link = document.createElement('a');
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = `${event.short_name}-${selected.title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-') + (blob.type.includes('png') ? '.png' : '.jpg');
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      window.open(selected.image, '_blank', 'noopener');
    }
  };

  const shareOnWhatsApp = async () => {
    if (!selected) return;
    const eventUrl = eventPageUrl(event.slug);
    const shareText = caption.includes(eventUrl) ? caption : `${caption} ${eventUrl}`;
    try {
      const response = await fetch(selected.image);
      if (!response.ok) throw new Error('Could not fetch the publicity image.');
      const blob = await response.blob();
      const extension = blob.type.includes('png') ? 'png' : 'jpg';
      const file = new File([blob], `${event.short_name}-${selected.title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-') + `.${extension}`, { type: blob.type || `image/${extension}` });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try {
          await navigator.share({ title: `${event.short_name} publicity`, text: shareText, files: [file] });
          return;
        } catch (shareError) {
          if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
        }
      }
    } catch {
      // The fallback below still gives desktop users the image and message.
    }

    await download();
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    toast.info('The image was downloaded. Attach it to the WhatsApp message.');
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card>
        <CardHeader><CardTitle>Flyers</CardTitle><CardDescription>Pick one to download or share.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {assets.length > 0
            ? <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">{assets.map((asset, index) => <button key={`${asset.title}-${index}`} type="button" onClick={() => setSelectedIndex(index)} aria-pressed={index === selectedIndex} className="group text-left"><img src={asset.image} alt="" className={cn('aspect-square w-full rounded-md border bg-muted object-cover', index === selectedIndex && 'ring-2 ring-primary ring-offset-2')} loading="lazy" /><span className="mt-2 block text-[15px] font-medium">{asset.title}</span></button>)}</div>
            : <p className="text-[15px] text-muted-foreground">Flyers for {event.short_name} will be added here by the media team.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="text-[15px]">Want one with your own photo?</p><Button variant="outline" size="sm" onClick={() => go(eventTabHref(event, 'attending-card'))}>Make your attending card</Button></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{selected ? selected.title : 'Caption'}</CardTitle></CardHeader>
        <CardContent className="grid gap-4">
          {selected && <img src={selected.image} alt="" className="aspect-square w-full rounded-md bg-muted object-contain" />}
          <p className="whitespace-pre-line rounded-md bg-muted p-4 text-[15px] leading-6">{caption}</p>
          <div className="grid gap-2">
            <Button onClick={() => void shareOnWhatsApp()} disabled={!selected}>Share on WhatsApp</Button>
            <div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => void copy()}>Copy caption</Button><Button variant="outline" onClick={() => void download()} disabled={!selected}>Download</Button></div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type Story = { id: number; name: string; meta: string; tag: string; quote: string; likes: number; status: string; created_at?: string | null };
const TOPICS = ['Healing', 'Ministry', 'Family', 'Provision', 'Salvation', 'Other'];
const MAX_TESTIMONY = 6000;
const STORY_STATUS: Record<string, { label: string; variant: 'success' | 'warning' | 'secondary' }> = {
  pending: { label: 'Waiting for review', variant: 'warning' },
  published: { label: 'Published', variant: 'success' },
  rejected: { label: 'Not published', variant: 'secondary' },
};

function TestimonialsPanel({ event }: { event: MivEvent }) {
  const [stories, setStories] = useState<Story[]>([]);
  const [mine, setMine] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [topic, setTopic] = useState('Healing');
  const [showName, setShowName] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(() => api(`/auth/testimonials?event=${encodeURIComponent(event.slug)}`)
    .then((data) => { setStories(data.testimonials ?? []); setMine(data.mine ?? []); })
    .catch((error) => toast.error(errorMessage(error, 'Could not load testimonies.')))
    .finally(() => setLoading(false)), [event.slug]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (text.trim().length < 10) { toast.warning('Please write at least 10 characters.', { title: 'A little more detail' }); return; }
    setSending(true);
    try {
      await api('/auth/testimonials', { method: 'POST', body: JSON.stringify({ type: 'Write', content: text.trim(), topic, show_name: showName, event: event.slug }) });
      setText('');
      toast.success('The media team will review it before it is published.', { title: 'Testimony received' });
      await load();
    } catch (submitError) {
      toast.error(errorMessage(submitError, 'Could not submit testimony.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid gap-6">
        {mine.length > 0 && (
          <Card>
            <CardHeader className="p-5 pb-1"><CardTitle>Your testimonies</CardTitle></CardHeader>
            <ul className="m-0 list-none divide-y px-5 py-0">
              {mine.map((story) => {
                const status = STORY_STATUS[story.status] ?? STORY_STATUS.pending;
                return <li key={story.id} className="py-4"><div className="flex flex-wrap items-center gap-2"><Badge variant={status.variant}>{status.label}</Badge><span className="text-sm text-muted-foreground">{story.tag}{story.created_at ? `, ${new Date(story.created_at).toLocaleDateString('en-NG', { dateStyle: 'medium' })}` : ''}</span></div><p className="mt-2 line-clamp-3 text-[15px] leading-6">{story.quote}</p></li>;
              })}
            </ul>
          </Card>
        )}
        {loading && <Skeleton className="h-40" />}
        {!loading && stories.length === 0 && <Empty title="No testimonies yet" text={`Be the first to share what God did at ${event.short_name}.`} />}
        {stories.length > 0 && (
          <Card>
            <CardHeader className="p-5 pb-1"><CardTitle>From the {event.short_name} family</CardTitle></CardHeader>
            <ul className="m-0 list-none divide-y px-5 py-0">
              {stories.map((story) => <li key={story.id} className="py-5"><p className="whitespace-pre-line text-base leading-7">{story.quote}</p><p className="mt-2 text-sm text-muted-foreground"><span className="font-medium text-foreground">{story.name}</span>{story.meta && `, ${story.meta}`} <Badge variant="outline" className="ml-1">{story.tag}</Badge></p></li>)}
            </ul>
          </Card>
        )}
      </div>
      <Card className="order-first lg:order-none lg:sticky lg:top-20">
        <CardHeader><CardTitle>Share your testimony</CardTitle><CardDescription>The media team reads it before it is published.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-5">
            <Field id="story" label={`What did God do at ${event.short_name}?`}><Textarea id="story" value={text} onChange={(changeEvent) => setText(changeEvent.target.value.slice(0, MAX_TESTIMONY))} className="min-h-36 text-base" />{text.length > MAX_TESTIMONY * 0.8 && <span className="text-sm text-muted-foreground">{MAX_TESTIMONY - text.length} characters left</span>}</Field>
            <div className="grid gap-2"><Label id="story-topic">Topic</Label><ToggleGroup type="single" variant="outline" value={topic} onValueChange={(next) => { if (next) setTopic(next); }} aria-labelledby="story-topic" className="flex-wrap justify-start gap-2">{TOPICS.map((item) => <ToggleGroupItem key={item} value={item} className={cn(choice, 'px-3')}>{item}</ToggleGroupItem>)}</ToggleGroup></div>
            <div className="flex items-center gap-2.5"><Checkbox id="story-name" checked={showName} onCheckedChange={(next) => setShowName(next === true)} /><Label htmlFor="story-name">Show my name when published</Label></div>
            <Button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send testimony'}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

const PRICE_FILTERS = [
  { label: 'All', test: () => true },
  { label: 'Under ₦20k', test: (hotel: Hotel) => hotel.price !== null && hotel.price < 20000 },
  { label: '₦20k–₦35k', test: (hotel: Hotel) => hotel.price !== null && hotel.price >= 20000 && hotel.price <= 35000 },
  { label: 'Over ₦35k', test: (hotel: Hotel) => hotel.price !== null && hotel.price > 35000 },
  { label: 'Conference rate', test: (hotel: Hotel) => hotel.conference_rate },
];

function HotelsPanel({ event }: { event: MivEvent }) {
  const [filter, setFilter] = useState('All');
  const hotels = event.hotels ?? [];
  if (hotels.length === 0) return <Empty title="Hotels coming soon" text={`Recommended places to stay for ${event.short_name} will be listed here once confirmed.`} />;
  const filters = PRICE_FILTERS.filter((item) => item.label === 'All' || hotels.some(item.test));
  const shown = hotels.filter(PRICE_FILTERS.find((item) => item.label === filter)?.test ?? (() => true));
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location || event.title)}`;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" variant="outline" value={filter} onValueChange={(next) => setFilter(next || 'All')} aria-label="Filter hotels" className="flex-wrap justify-start gap-2">{filters.map((item) => <ToggleGroupItem key={item.label} value={item.label} className={cn(choice, 'h-9 px-3')}>{item.label}</ToggleGroupItem>)}</ToggleGroup>
        <Button variant="outline" size="sm" asChild><a href={directions} target="_blank" rel="noreferrer">Directions to the venue<Icon name="external" /></a></Button>
      </div>
      <p className="max-w-prose text-[15px] leading-6 text-muted-foreground">Book directly with the hotel. Mention {event.short_name} to ask for the conference rate where it’s offered.</p>
      {shown.length === 0 && <Empty title="No hotels match" text="Try another price range." />}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((hotel) => (
          <Card key={hotel.name} className="flex flex-col overflow-hidden">
            <img src={hotel.image || '/images/photos/lp-hotel.webp'} alt="" className="aspect-[3/2] w-full bg-muted object-cover" loading="lazy" />
            <CardContent className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="text-base font-semibold leading-snug">{hotel.name}</h3><p className="text-sm text-muted-foreground">{[hotel.area, hotel.distance].filter(Boolean).join(', ')}</p></div>
                {hotel.price !== null && <p className="shrink-0 text-right font-semibold tabular-nums leading-snug">₦{hotel.price.toLocaleString()}<span className="block text-sm font-normal text-muted-foreground">per night</span></p>}
              </div>
              {hotel.conference_rate && <Badge variant="success" className="mt-3 w-fit">Conference rate</Badge>}
              {hotel.notes && <p className="mt-3 text-[15px] leading-6 text-muted-foreground">{hotel.notes}</p>}
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                {hotel.phone && <Button size="sm" asChild><a href={`tel:${hotel.phone.replace(/\s+/g, '')}`}>Call</a></Button>}
                {hotel.phone && <Button size="sm" variant="outline" asChild><a href={`https://wa.me/${hotel.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello, I'm attending ${event.short_name} and would like to book a room.`)}`} target="_blank" rel="noreferrer">WhatsApp</a></Button>}
                {hotel.url && <Button size="sm" variant="outline" asChild><a href={hotel.url} target="_blank" rel="noreferrer">Website</a></Button>}
                <Button size="sm" variant="outline" asChild><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hotel.name} ${hotel.area ?? ''}`)}`} target="_blank" rel="noreferrer">Map</a></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

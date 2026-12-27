'use client';

import { errorMessage, toast } from '../../lib/toast';
import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { API_URL } from '../../lib/api';
import { api } from './adminApi';
import { PasswordInput } from './adminUi';
import EventContentManager from './EventContentManager';
import EventsManager from './EventsManager';
import LandingContentManager from './LandingContentManager';
import { RegistrantsView, TeamsView } from './PeopleViews';
import { FollowUpsView, PartnersView } from './EngagementViews';
import { BroadcastsView, CheckInView, PartnerEnquiriesView, TestimoniesView } from './OperationsViews';
import OverviewView from './OverviewView';
import { AdminOrdersView, ShopProductsView } from './ShopAdminViews';
import { SettingsView } from './SettingsView';
import { AdminIcon, type AdminIconName } from './AdminIcons';
import { hasPermission, permissionSummary, type AdminPermission, type AdminPermissions } from './adminPermissions';
import { landingFonts } from '../landing/fonts';
import { photoSet } from '../../lib/photos';
import { ExternalLink, LogOut, Menu, RefreshCw, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { matchLabel } from '@/components/ui/combobox';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetCloseButton, SheetContent, SheetTitle } from '@/components/ui/sheet';

export type AdminPage = 'Overview' | 'Registrants' | 'Teams' | 'Accommodation' | 'Events' | 'Event content' | 'Broadcasts' | 'Testimonies' | 'Check-in' | 'Meals' | 'Landing page' | 'Partners' | 'Partner enquiries' | 'Follow-ups' | 'Shop products' | 'Store orders' | 'Settings';
/** Each page and the permission(s) that unlock it. `null` = every admin. */
const navigation: { group: string; items: { label: AdminPage; icon: AdminIconName; permission: AdminPermission | AdminPermission[] | null }[] }[] = [
  { group: '', items: [{ label: 'Overview', icon: 'home', permission: null }] },
  { group: 'People', items: [{ label: 'Registrants', icon: 'users', permission: 'people' }, { label: 'Teams', icon: 'team', permission: 'people' }, { label: 'Accommodation', icon: 'bed', permission: 'accommodation' }] },
  { group: 'Events', items: [{ label: 'Events', icon: 'calendar', permission: 'events' }, { label: 'Event content', icon: 'layers', permission: 'events' }, { label: 'Partners', icon: 'handshake', permission: 'partners' }, { label: 'Follow-ups', icon: 'send', permission: 'follow_ups' }] },
  { group: 'Event day', items: [{ label: 'Check-in', icon: 'scan', permission: 'check_in' }, { label: 'Meals', icon: 'meal', permission: 'meals' }] },
  { group: 'Media', items: [{ label: 'Broadcasts', icon: 'megaphone', permission: 'media' }, { label: 'Testimonies', icon: 'heart', permission: 'media' }, { label: 'Landing page', icon: 'globe', permission: 'media' }, { label: 'Partner enquiries', icon: 'mail', permission: ['media', 'partners'] }] },
  { group: 'Shop', items: [{ label: 'Shop products', icon: 'tag', permission: 'merch' }, { label: 'Store orders', icon: 'bag', permission: ['finance', 'merch'] }] },
  { group: '', items: [{ label: 'Settings', icon: 'settings', permission: null }] },
];
const PAGE_PERMISSION = Object.fromEntries(navigation.flatMap((section) => section.items.map((item) => [item.label, item.permission]))) as Record<AdminPage, AdminPermission | AdminPermission[] | null>;
export const canOpen = (permissions: AdminPermissions, page: AdminPage) => PAGE_PERMISSION[page] === null || hasPermission(permissions, PAGE_PERMISSION[page] as AdminPermission | AdminPermission[]);

/** URL segment for each admin page: /admin/<slug>. Overview is /admin. */
const PAGE_SLUGS: Record<AdminPage, string> = {
  Overview: '', Registrants: 'registrants', Teams: 'teams', Accommodation: 'accommodation',
  Events: 'events', 'Event content': 'event-content', Broadcasts: 'broadcasts', Testimonies: 'testimonies', 'Check-in': 'check-in', Meals: 'meals',
  'Landing page': 'landing-page', Partners: 'partners', 'Partner enquiries': 'partner-enquiries', 'Follow-ups': 'follow-ups',
  'Shop products': 'shop-products', 'Store orders': 'store-orders', Settings: 'settings',
};
const pageHref = (page: AdminPage) => `/admin${PAGE_SLUGS[page] ? `/${PAGE_SLUGS[page]}` : ''}`;
const pageFromPath = (pathname: string): AdminPage | null => {
  const slug = pathname.replace(/^\/admin\/?/, '').split('/')[0] ?? '';
  return (Object.entries(PAGE_SLUGS).find(([, value]) => value === slug)?.[0] as AdminPage | undefined) ?? null;
};

const PAGE_HINTS: Partial<Record<AdminPage, string>> = {
  Events: 'Create events and choose what shows on the website.',
  'Event content': 'Programme, livestream, publicity kit and hotels for each event dashboard.',
  'Landing page': 'Everything on the public home page.',
  Broadcasts: 'Announcements appear on every delegate’s dashboard.',
  'Check-in': 'Welcome desk: scan passes with the camera as delegates arrive each day.',
  Partners: 'Partners and sponsors shown on each event page.',
  Meals: 'Meal points: scan tickets to serve breakfast, lunch or dinner.',
  Accommodation: 'Delegates who asked for a room, by event.',
  'Store orders': 'Paid orders and what to hand over at the store.',
};

type Account = { id: number; name: string; email: string; permissions: AdminPermissions };

export default function AdminDashboardFunctional() {
  const pathname = usePathname();
  const router = useRouter();
  const routed = pageFromPath(pathname);
  const active: AdminPage = routed ?? 'Overview';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loginRequired, setLoginRequired] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = async () => {
    setLoading(true);
    try {
      setAccount((await api('/admin/account')).admin);
      setLoginRequired(false);
      setRefreshKey((key) => key + 1);
    } catch (loadError) {
      if (String(loadError).toLowerCase().includes('unauthorized') || String(loadError).toLowerCase().includes('admin access') || String(loadError).toLowerCase().includes('unauthenticated')) setLoginRequired(true);
      else toast.error(errorMessage(loadError, 'Could not load the admin dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!window.localStorage.getItem('jan-conf-session')) {
      setLoginRequired(true);
      setLoading(false);
      return;
    }
    void load();
  }, []);

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    window.localStorage.removeItem('jan-conf-session');
    window.location.assign('/');
  };

  const permissions = account?.permissions ?? null;
  const allowed = account ? canOpen(permissions, active) : true;

  // Unknown /admin/<thing> addresses, and pages this admin can't use, fall back to the overview.
  useEffect(() => { if (!routed) router.replace('/admin'); }, [routed, router]);
  useEffect(() => { if (account && !allowed) { toast.warning(`You don't have access to ${active}.`); router.replace('/admin'); } }, [account, allowed, active, router]);
  useEffect(() => { document.title = `${active} · MIV Admin`; setMobileNavOpen(false); }, [active]);

  // Ctrl/Cmd + K opens the page search.
  useEffect(() => {
    const open = (event: KeyboardEvent) => { if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); setSearchOpen((value) => !value); } };
    window.addEventListener('keydown', open);
    return () => window.removeEventListener('keydown', open);
  }, []);

  const select = (page: AdminPage) => {
    router.push(pageHref(page));
    setMobileNavOpen(false);
  };

  if (loginRequired) return <AdminLogin onLoggedIn={() => { setLoginRequired(false); void load(); }} />;
  if (loading || !account) return <LoadingShell />;

  return (
    <main data-app className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className="hidden h-full w-64 shrink-0 flex-col bg-primary px-3 py-4 text-primary-foreground lg:flex">
        <Brand />
        <AdminNav active={active} permissions={permissions} onNavigate={() => setMobileNavOpen(false)} />
      </aside>
      <div className="flex h-full min-w-0 flex-1 flex-col">
        <header className="z-30 flex h-16 shrink-0 items-center gap-2 border-b px-4 lg:px-8">
          <Button variant="outline" size="icon" onClick={() => setMobileNavOpen(true)} className="mr-1 shrink-0 lg:hidden" aria-label="Open menu"><Menu /></Button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{active}</h1>
          <Button variant="outline" onClick={() => setSearchOpen(true)} className="hidden w-56 justify-start font-normal text-muted-foreground md:flex"><Search />Go to page<kbd className="ml-auto font-sans text-[13px]">⌘K</kbd></Button>
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)} className="md:hidden" aria-label="Go to page"><Search /></Button>
          <Button variant="ghost" size="icon" onClick={() => void load()} aria-label="Refresh" title="Refresh"><RefreshCw /></Button>
          <AccountMenu account={account} onSettings={() => select('Settings')} onLogout={() => void logout()} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8"><div key={`${active}-${refreshKey}`}>
            {PAGE_HINTS[active] && <p className="mb-5 max-w-prose text-[15px] leading-6 text-muted-foreground">{PAGE_HINTS[active]}</p>}
            {allowed && <>
              {active === 'Overview' && <OverviewView permissions={permissions} select={select} />}
              {active === 'Registrants' && <RegistrantsView canDelete={hasPermission(permissions, 'delete_people')} />}
              {active === 'Teams' && <TeamsView />}
              {active === 'Accommodation' && <RegistrantsView accommodation />}
              {active === 'Events' && <EventsManager onManageContent={() => select('Event content')} />}
              {active === 'Event content' && <EventContentManager />}
              {active === 'Broadcasts' && <BroadcastsView />}
              {active === 'Testimonies' && <TestimoniesView />}
              {active === 'Check-in' && <CheckInView desk="check-in" />}
              {active === 'Meals' && <CheckInView desk="meals" />}
              {active === 'Landing page' && <LandingContentManager />}
              {active === 'Partners' && <PartnersView />}
              {active === 'Partner enquiries' && <PartnerEnquiriesView canAddPartner={hasPermission(permissions, 'partners')} />}
              {active === 'Follow-ups' && <FollowUpsView />}
              {active === 'Shop products' && <ShopProductsView />}
              {active === 'Store orders' && <AdminOrdersView />}
              {active === 'Settings' && <SettingsView onProfileChange={(profile) => setAccount((current) => current ? { ...current, name: profile.name, email: profile.email } : current)} />}
            </>}
          </div></section>
        </div>
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" data-app className="bg-primary px-3 pb-[max(env(safe-area-inset-bottom),20px)] pt-4 text-primary-foreground lg:hidden">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <div className="flex items-center justify-between"><Brand /><SheetCloseButton label="Close menu" className="rounded-md bg-transparent text-primary-foreground hover:bg-white/10" /></div>
          <AdminNav active={active} permissions={permissions} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>
      <PageSearch open={searchOpen} onOpenChange={setSearchOpen} permissions={permissions} onSelect={select} />
    </main>
  );
}

/** Jump to any page this admin can open. */
function PageSearch({ open, onOpenChange, permissions, onSelect }: { open: boolean; onOpenChange: (open: boolean) => void; permissions: AdminPermissions; onSelect: (page: AdminPage) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg overflow-hidden rounded-t-xl sm:mt-[14vh] sm:rounded-xl">
        <DialogTitle className="sr-only">Go to page</DialogTitle>
        <Command filter={matchLabel}>
          <CommandInput placeholder="Which page do you need?" className="h-12" />
          <CommandList className="max-h-[min(420px,60dvh)]">
            <CommandEmpty>No page by that name.</CommandEmpty>
            <CommandGroup>
              {navigation.flatMap((section) => section.items).filter((item) => canOpen(permissions, item.label)).map((item) => (
                <CommandItem key={item.label} value={item.label} keywords={[item.label, PAGE_HINTS[item.label] ?? '']} onSelect={() => { onOpenChange(false); onSelect(item.label); }} className="gap-3 py-2.5"><AdminIcon name={item.icon} size={18} />{item.label}</CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function AccountMenu({ account, onSettings, onLogout }: { account: Account; onSettings: () => void; onLogout: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="ml-1 rounded-full" aria-label="Your account"><Avatar className="size-9"><AvatarFallback className="bg-primary text-sm font-medium text-primary-foreground">{account.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</AvatarFallback></Avatar></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal"><span className="block truncate font-medium">{account.name}</span><span className="block truncate text-sm text-muted-foreground">{permissionSummary(account.permissions)}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSettings}><AdminIcon name="settings" size={16} />Settings</DropdownMenuItem>
        <DropdownMenuItem asChild><a href="/" target="_blank" rel="noreferrer"><ExternalLink />View website</a></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onLogout}><LogOut />Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LoadingShell() {
  return (
    <main data-app className="flex h-dvh bg-background" aria-busy="true" aria-label="Loading admin dashboard">
      <div className="hidden w-64 bg-primary lg:block" />
      <div className="flex-1">
        <div className="flex h-16 items-center border-b px-4 lg:px-8"><Skeleton className="h-6 w-40" /></div>
        <div className="grid gap-6 px-4 py-6 lg:grid-cols-3 lg:px-8"><Skeleton className="h-80 lg:col-span-2" /><Skeleton className="h-80" /></div>
      </div>
    </main>
  );
}

const loginPhoto = '/images/photos/hd/crowd-stage-1600.webp';

function AdminLogin({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSubmitting(true); setFailed('');
    try {
      const response = await fetch(API_URL + '/admin/login', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, device_name: 'jan-conf-admin-web' }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Admin login failed.');
      window.localStorage.setItem('jan-conf-session', data.token); onLoggedIn();
    } catch (loginError) { setFailed(errorMessage(loginError, 'We could not log you in. Check your email and password.')); }
    finally { setSubmitting(false); }
  };
  return (
    <main className={`${landingFonts} grid min-h-dvh bg-white text-foreground lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]`} data-app>
      <aside className="relative hidden bg-[#06142b] text-white lg:block">
        <img src={loginPhoto} {...photoSet(loginPhoto, '100vw')} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,20,43,.95)_6%,rgba(6,20,43,.35)_45%,transparent_70%)]" />
        <p className="absolute inset-x-12 bottom-12 m-0 max-w-[560px] font-[family-name:var(--font-quote)] text-[clamp(34px,3.2vw,50px)] italic leading-[1.12] [text-wrap:balance]">Everything behind every MIV gathering, in one place.</p>
      </aside>
      <div className="flex flex-col">
        <header className="flex items-center gap-3 bg-[#03284a] px-6 py-4 text-white lg:bg-white lg:px-12 lg:pt-10 lg:text-[#00203f]">
          <img src="/images/miv-logo.png" alt="" className="h-12 w-12 object-contain" />
          <span className="text-lg font-bold leading-[1.1]">The Men of<br />Issachar Vision</span>
        </header>
        <form onSubmit={submit} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-6 py-10">
          <div>
            <h1 className="m-0 text-3xl font-semibold tracking-tight">Admin log in</h1>
            <p className="m-0 mt-1.5 text-base text-muted-foreground">Use the email and password for your admin account.</p>
          </div>
          {failed && <p role="alert" className="m-0 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-[15px] font-medium leading-6 text-destructive">{failed}</p>}
          <div className="grid gap-2"><Label htmlFor="admin-email">Email address</Label><Input id="admin-email" required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 md:text-base" /></div>
          <div className="grid gap-2"><Label htmlFor="admin-password">Password</Label><PasswordInput id="admin-password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 md:text-base" /></div>
          <Button type="submit" size="lg" disabled={submitting} className="h-12 text-base">{submitting ? 'Logging in…' : 'Log in'}</Button>
          <p className="m-0 text-[15px] text-muted-foreground">Looking for your event ticket? <a href="/" className="font-medium text-foreground underline underline-offset-4">Go to the MIV site</a></p>
        </form>
      </div>
    </main>
  );
}

function Brand() { return <div className="flex h-10 items-center gap-3 px-2"><img src="/images/miv-logo.png" alt="" className="size-9 object-contain" /><span className="text-[17px] font-semibold">MIV Admin</span></div>; }

function AdminNav({ active, permissions, onNavigate }: { active: AdminPage; permissions: AdminPermissions; onNavigate: () => void }) {
  const sections = navigation.map((section) => ({ ...section, items: section.items.filter((item) => canOpen(permissions, item.label)) })).filter((section) => section.items.length > 0);
  return (
    <nav className="no-scrollbar mt-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto" aria-label="Admin navigation">
      {sections.map((section, index) => (
        <div key={`${section.group}-${index}`} className="grid gap-px">
          {section.group && <p className="mb-0.5 px-3 text-[13px] leading-5 text-white/60">{section.group}</p>}
          {section.items.map((item) => <Link key={item.label} href={pageHref(item.label)} onClick={onNavigate} aria-current={active === item.label ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-md px-3 py-1 text-[15px] leading-6 text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white', active === item.label && 'bg-white font-medium text-primary hover:bg-white hover:text-primary')}><AdminIcon name={item.icon} size={18} />{item.label}</Link>)}
        </div>
      ))}
    </nav>
  );
}

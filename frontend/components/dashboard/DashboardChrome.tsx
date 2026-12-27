'use client';

import { useState, type ReactNode } from 'react';
import type { EventRegistration } from '../../lib/events';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { matchLabel, openWithoutKeyboard } from '@/components/ui/combobox';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** Small stroke icon set for the dashboard chrome. */
const paths: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  bag: <><path d="M5 8h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>,
  logout: <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5M5 12h11" /></>,
  chevron: <path d="m7 10 5 5 5-5" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  ticket: <><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7Z" /><path d="M14 5v14" strokeDasharray="2 2" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>,
  play: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m10 9 5 3-5 3V9Z" /></>,
  badge: <><rect x="4" y="3" width="16" height="18" rx="3" /><circle cx="12" cy="10" r="3" /><path d="M8 17c1-2 2.4-3 4-3s3 1 4 3" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2" /></>,
  megaphone: <><path d="M3 10v4a1 1 0 0 0 1 1h3l9 5V4L7 9H4a1 1 0 0 0-1 1Z" /><path d="M19.5 9a4 4 0 0 1 0 6" /></>,
  heart: <path d="M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.5-7.5 10-7.5 10Z" />,
  bed: <><path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6" /><circle cx="7" cy="11" r="2" /></>,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 14h2M14 18v2h2M18 18h2v2" /></>,
  live: <><circle cx="12" cy="12" r="2" /><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8" /></>,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>,
};

export function Icon({ name, size = 20, className = '' }: { name: keyof typeof paths; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>;
}

/**
 * Dropdown for jumping between registered events. The list scrolls inside
 * the popover, so the sidebar stays the same height however many events
 * someone joins.
 */
export function EventSwitcher({ registrations, activeSlug, go, compact = false }: { registrations: EventRegistration[]; activeSlug: string | null; go: (href: string) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const active = registrations.find((registration) => registration.event.slug === activeSlug);
  const choose = (href: string) => { setOpen(false); go(href); };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label="Your events"
          className={`flex w-full min-w-0 items-center gap-2.5 rounded-md border bg-background text-left transition-colors hover:bg-accent ${compact ? 'h-10 px-2' : 'p-2'}`}
        >
          <span className={`grid shrink-0 place-items-center overflow-hidden rounded bg-muted text-muted-foreground ${compact ? 'size-7' : 'size-9'}`}>
            {active?.event.image ? <img src={active.event.image} alt="" className="size-full object-cover" /> : <Icon name="calendar" size={16} />}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-medium text-foreground">{active ? active.event.short_name : 'Choose an event'}</span>
            {!compact && <span className="block truncate text-[13px] text-muted-foreground">{active ? active.event.date_label : `${registrations.length} registered`}</span>}
          </span>
          <Icon name="chevron" size={16} className={`shrink-0 text-muted-foreground transition ${open ? 'rotate-180' : ''}`} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" onOpenAutoFocus={openWithoutKeyboard} className="w-[--radix-popover-trigger-width] min-w-[min(88vw,280px)] rounded-lg p-0">
        <Command filter={matchLabel} defaultValue={activeSlug ?? undefined}>
          <CommandInput placeholder="Search your events" aria-label="Search your events" />
          <CommandList>
            <CommandEmpty>No match found.</CommandEmpty>
            <CommandGroup heading={`Your events (${registrations.length})`}>
              {registrations.map((registration) => (
                <CommandItem key={registration.id} value={registration.event.slug} keywords={[registration.event.short_name, registration.event.title, registration.event.date_label]} onSelect={() => choose(`/dashboard/events/${registration.event.slug}`)} className="gap-3">
                  <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-muted">{registration.event.image && <img src={registration.event.image} alt="" className="h-full w-full object-cover" />}</span>
                  <span className="min-w-0 flex-1"><strong className="block truncate">{registration.event.short_name}</strong><span className="block truncate text-xs text-muted-foreground">{registration.event.date_label}</span></span>
                  {registration.event.slug === activeSlug && <Icon name="check" size={16} className="shrink-0 text-[#1469a9]" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        <div className="grid grid-cols-2 gap-1 border-t p-1">
          <Button variant="ghost" size="sm" onClick={() => choose('/dashboard')}>My events</Button>
          <Button variant="ghost" size="sm" onClick={() => choose('/dashboard/events')}>Find more</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Avatar button with a profile / log out menu, used in the top bar. */
export function AccountMenu({ name, email, initials, photoUrl, onProfile, onLogout }: { name: string; email: string; initials: string; photoUrl: string | null; onProfile: () => void; onLogout: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu"><UserAvatar initials={initials} photoUrl={photoUrl} /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel><span className="block truncate">{name}</span><span className="block truncate font-normal text-muted-foreground">{email}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onProfile} className="py-2"><Icon name="user" />Profile</DropdownMenuItem>
          <DropdownMenuItem onSelect={onLogout} className="py-2"><Icon name="logout" />Log out</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserAvatar({ initials, photoUrl, className }: { initials: string; photoUrl: string | null; className?: string }) {
  return <Avatar className={cn('size-9', className)}>{photoUrl && <AvatarImage src={photoUrl} alt="" className="object-cover" />}<AvatarFallback className="bg-primary text-[13px] font-medium text-primary-foreground">{initials}</AvatarFallback></Avatar>;
}

export type BottomNavItem = { key: string; label: string; icon: keyof typeof paths; active: boolean; onClick: () => void };

/**
 * Phone/tablet bottom navigation: icon over label.
 * Pages using it add `pb-[calc(5.5rem+env(safe-area-inset-bottom))]` to their scroll area.
 */
export function BottomNav({ items, label }: { items: BottomNavItem[]; label: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background px-1 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label={label}>
      <ul className="m-0 mx-auto flex max-w-xl list-none justify-around p-0">
        {items.map((item) => (
          <li key={item.key} className="min-w-0 flex-1">
            <button type="button" onClick={item.onClick} aria-current={item.active ? 'page' : undefined} className={cn('flex min-h-[58px] w-full flex-col items-center justify-center gap-1 px-1 text-xs transition-colors', item.active ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
              <Icon name={item.icon} size={22} />
              <span className="max-w-full truncate leading-none">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

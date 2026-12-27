'use client';

import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Stats, input } from './adminUi';
import { AdminIcon, type AdminIconName } from './AdminIcons';
import { useEventOptions } from './PeopleViews';
import type { AdminPage } from './AdminDashboardFunctional';
import { hasPermission, type AdminPermission, type AdminPermissions } from './adminPermissions';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Skeleton } from '@/components/ui/skeleton';

type Overview = { event: { slug: string; short_name: string } | null; registered: number; onsite: number; online: number; checked_in: number; accommodation: number; daily: { label: string; value: number }[]; capacity: { label: string; value: number }[] };
type Task = { page: AdminPage; icon: AdminIconName; one: string; many: string; permission: AdminPermission | AdminPermission[]; count: () => Promise<number> };

/** Work waiting for someone. Each count comes from the same list its page shows. */
const TASKS: Task[] = [
  { page: 'Registrants', icon: 'users', one: 'registrant to approve', many: 'registrants to approve', permission: 'people', count: async () => (await api('/admin/registrants?per_page=5')).counts?.pending ?? 0 },
  { page: 'Testimonies', icon: 'heart', one: 'testimony to review', many: 'testimonies to review', permission: 'media', count: async () => (await api('/admin/testimonials')).testimonials.filter((item: { status: string }) => item.status === 'pending').length },
  { page: 'Partner enquiries', icon: 'mail', one: 'new partner enquiry', many: 'new partner enquiries', permission: ['media', 'partners'], count: async () => (await api('/admin/partner-inquiries')).inquiries.filter((item: { status: string }) => item.status === 'new').length },
  { page: 'Store orders', icon: 'bag', one: 'paid order to hand over', many: 'paid orders to hand over', permission: ['finance', 'merch'], count: async () => (await api('/admin/shop/orders')).orders.filter((item: { status: string; collected_at: string | null }) => item.status === 'paid' && !item.collected_at).length },
];

/** Headline numbers for every event, or one event picked from the filter. */
export default function OverviewView({ permissions, select }: { permissions: AdminPermissions; select: (page: AdminPage) => void }) {
  const events = useEventOptions();
  const [eventSlug, setEventSlug] = useState('');
  const [overview, setOverview] = useState<Overview | null>(null);

  useEffect(() => {
    let cancelled = false;
    setOverview(null);
    void api(`/admin/overview${eventSlug ? `?event=${encodeURIComponent(eventSlug)}` : ''}`)
      .then((data) => { if (!cancelled) setOverview(data); })
      .catch((error) => toast.error(errorMessage(error, 'Could not load the overview.')));
    return () => { cancelled = true; };
  }, [eventSlug]);

  const desks = ([['Check-in', 'Open welcome desk', 'check_in'], ['Meals', 'Open meal point', 'meals']] as [AdminPage, string, AdminPermission][]).filter(([, , permission]) => hasPermission(permissions, permission));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Combobox value={eventSlug} onValueChange={setEventSlug} options={[{ value: '', label: 'All events' }, ...events.map((item) => ({ value: item.slug, label: item.short_name }))]} searchPlaceholder="Search events" className={cn(input, 'sm:w-64')} aria-label="Show numbers for" />
        {desks.length > 0 && <div className="flex flex-wrap gap-2">{desks.map(([page, label]) => <Button key={page} variant="outline" onClick={() => select(page)}><AdminIcon name={page === 'Meals' ? 'meal' : 'scan'} />{label}</Button>)}</div>}
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {overview ? (
          <div className="grid min-w-0 gap-6">
            <Registrations overview={overview} />
            <Stats items={[
              { label: 'Onsite', value: overview.onsite.toLocaleString() },
              { label: 'Online', value: overview.online.toLocaleString() },
              { label: 'Checked in', value: overview.checked_in.toLocaleString() },
              { label: 'Need a room', value: overview.accommodation.toLocaleString() },
            ]} />
          </div>
        ) : <Skeleton className="h-[460px]" />}
        <div className="grid gap-6">
          <Waiting permissions={permissions} select={select} />
          {overview && (
            <Card>
              <CardHeader className="p-5 pb-4"><CardTitle>Who’s coming</CardTitle></CardHeader>
              <CardContent className="p-5 pt-0">
                <dl className="m-0 grid gap-4">
                  {overview.capacity.map((item) => (
                    <div key={item.label} className="grid grid-cols-[1fr_auto] gap-y-1.5 text-[15px] leading-5">
                      <dt>{item.label}</dt><dd className="m-0 font-medium tabular-nums">{item.value.toLocaleString()}</dd>
                      <span aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (item.value / Math.max(1, ...overview.capacity.map((entry) => entry.value))) * 100)}%` }} /></span>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** The total, and how many people signed up on each of the last 14 days. */
function Registrations({ overview }: { overview: Overview }) {
  const max = Math.max(1, ...overview.daily.map((day) => day.value));
  const recent = overview.daily.reduce((sum, day) => sum + day.value, 0);
  return (
    <Card>
      <CardHeader className="p-6 pb-0">
        <CardDescription>{overview.event ? `Registered for ${overview.event.short_name}` : 'Registered people'}</CardDescription>
        <CardTitle className="text-4xl tabular-nums sm:text-5xl">{overview.registered.toLocaleString()}</CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <p className="mb-6 text-[15px] text-muted-foreground"><span className="font-medium text-foreground">{recent.toLocaleString()}</span> in the last {overview.daily.length} days</p>
        <ol className="m-0 flex h-52 list-none items-stretch gap-1 p-0 sm:gap-2" aria-label="Registrations per day">
          {overview.daily.map((day, index) => (
            <li key={`${day.label}-${index}`} className="group flex min-w-0 flex-1 flex-col text-center text-[13px] leading-5 tabular-nums text-muted-foreground" aria-label={`Day ${day.label}: ${day.value}`}>
              <span className="flex min-h-0 flex-1 flex-col justify-end border-b">
                <span className={cn('group-hover:text-foreground', day.value === max ? 'font-medium text-foreground' : 'opacity-0 transition-opacity group-hover:opacity-100')}>{day.value}</span>
                <span className={cn('mx-auto w-full max-w-9 rounded-t-sm transition-colors group-hover:bg-primary', index === overview.daily.length - 1 ? 'bg-primary' : 'bg-primary/25')} style={{ height: `${(day.value / max) * 88}%` }} />
              </span>
              <span className="mt-1.5">{day.label}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function Waiting({ permissions, select }: { permissions: AdminPermissions; select: (page: AdminPage) => void }) {
  const [counts, setCounts] = useState<Partial<Record<AdminPage, number>> | null>(null);
  const tasks = TASKS.filter((task) => hasPermission(permissions, task.permission));

  useEffect(() => {
    let cancelled = false;
    // A list that fails to load is left out; its own page reports the error.
    void Promise.all(TASKS.filter((task) => hasPermission(permissions, task.permission)).map((task) => task.count().then((count) => [task.page, count] as const).catch(() => null)))
      .then((results) => { if (!cancelled) setCounts(Object.fromEntries(results.filter((result) => result !== null))); });
    return () => { cancelled = true; };
  }, [permissions]);

  if (tasks.length === 0) return null;
  const open = tasks.filter((task) => (counts?.[task.page] ?? 0) > 0);
  const failed = counts !== null && Object.keys(counts).length < tasks.length;
  return (
    <Card>
      <CardHeader className="p-5 pb-2"><CardTitle>Waiting for you</CardTitle></CardHeader>
      {counts === null ? <CardContent className="grid gap-3 p-5 pt-2">{tasks.map((task) => <Skeleton key={task.page} className="h-9" />)}</CardContent>
        : open.length === 0 ? <CardContent className="p-5 pt-1 text-[15px] leading-6 text-muted-foreground">{failed ? 'Some lists could not be loaded. Refresh to try again.' : 'Nothing right now. You’re up to date.'}</CardContent>
        : (
          <ul className="m-0 list-none p-2 pt-0">
            {open.map((task) => {
              const count = counts[task.page] ?? 0;
              return <li key={task.page}><Button variant="ghost" onClick={() => select(task.page)} className="h-auto w-full justify-start gap-3 px-3 py-2.5 text-[15px] font-normal"><AdminIcon name={task.icon} className="text-muted-foreground" /><span className="min-w-0 flex-1 truncate text-left"><strong className="font-semibold tabular-nums">{count}</strong> {count === 1 ? task.one : task.many}</span><ChevronRight className="text-muted-foreground" /></Button></li>;
            })}
          </ul>
        )}
    </Card>
  );
}

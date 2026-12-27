'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Plus, X, Ellipsis } from 'lucide-react';
import { eventPageUrl, type MivEvent } from '../../lib/events';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, ImageInput, SwitchRow, choice } from './adminUi';
import { DataTable, Pagination, StatusTabs, TableToolbar, useClientTable, type Column } from './table';
import { EventThumb } from '../dashboard/ui';
import { confirmAction } from '../../lib/confirm';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

type AdminEvent = MivEvent & { registrations_count: number; sort_order: number };
type Draft = {
  title: string; short_name: string; slug: string; summary: string; description: string; date_label: string;
  starts_at: string; ends_at: string; location: string; image: string; attendance_options: string[]; day_options: string[];
  is_featured: boolean; registration_open: boolean; sort_order: number;
};

const ATTENDANCE = ['Onsite', 'Online'];
const emptyDraft: Draft = { title: '', short_name: '', slug: '', summary: '', description: '', date_label: 'Date TBA', starts_at: '', ends_at: '', location: '', image: '', attendance_options: ['Onsite', 'Online'], day_options: [], is_featured: false, registration_open: true, sort_order: 100 };

/** ISO timestamp → "2027-01-19T17:00" in Lagos time for <input type="datetime-local">. */
function toLagosInput(iso: string | null) {
  if (!iso) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
const fromLagosInput = (value: string) => (value ? `${value}:00+01:00` : null);

function toDraft(event: AdminEvent): Draft {
  return {
    title: event.title, short_name: event.short_name, slug: event.slug, summary: event.summary ?? '', description: event.description ?? '', date_label: event.date_label,
    starts_at: toLagosInput(event.starts_at), ends_at: toLagosInput(event.ends_at), location: event.location ?? '', image: event.image ?? '',
    attendance_options: event.attendance_options, day_options: event.day_options, is_featured: event.is_featured, registration_open: event.registration_open, sort_order: event.sort_order ?? 100,
  };
}

function EventForm({ initial, editingSlug, onDone, onCancel }: { initial: Draft; editingSlug: string | null; onDone: () => Promise<void>; onCancel: () => void }) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [newDay, setNewDay] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Draft>(field: K, value: Draft[K]) => setDraft((current) => ({ ...current, [field]: value }));

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setSaving(true);
    try {
      const body = JSON.stringify({ ...draft, starts_at: fromLagosInput(draft.starts_at), ends_at: fromLagosInput(draft.ends_at), summary: draft.summary || null, description: draft.description || null, location: draft.location || null, image: draft.image || null });
      await api(editingSlug ? `/admin/events/${editingSlug}` : '/admin/events', { method: editingSlug ? 'PATCH' : 'POST', body });
      toast.success(editingSlug ? `${draft.short_name} saved.` : `${draft.short_name} created. Add its programme under Event content.`);
      await onDone();
    } catch (error) { toast.error(errorMessage(error, 'Could not save the event.')); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{editingSlug ? `Edit ${initial.short_name}` : 'New event'}</h2>
        <Button type="button" onClick={onCancel} variant="outline" size="sm">Back to events</Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5 grid content-start gap-4 md:grid-cols-2">
          <Field title="Full title" className="md:col-span-2"><Input required value={draft.title} onChange={(event) => set('title', event.target.value)} placeholder="International Ministers' & Leadership Conference" /></Field>
          <Field title="Short name"><Input required value={draft.short_name} onChange={(event) => set('short_name', event.target.value)} placeholder="IMLC" /></Field>
          <Field title="Web address"><span className="flex h-10 items-center rounded-md border border-input pl-3 text-sm text-muted-foreground shadow-sm focus-within:ring-1 focus-within:ring-ring">/events/<Input value={draft.slug} onChange={(event) => set('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} className="h-full border-0 pl-0 text-foreground shadow-none focus-visible:ring-0" placeholder="from short name" /></span></Field>
          <Field title="Summary (on event cards)" className="md:col-span-2"><Textarea value={draft.summary} onChange={(event) => set('summary', event.target.value)} maxLength={300} className="min-h-20" /></Field>
          <Field title="Description" className="md:col-span-2"><Textarea value={draft.description} onChange={(event) => set('description', event.target.value)} maxLength={4000} className="min-h-28" /></Field>
          <Field title="Date shown to people"><Input required value={draft.date_label} onChange={(event) => set('date_label', event.target.value)} placeholder="19–24 Jan 2027 or Date TBA" /></Field>
          <Field title="Location"><Input value={draft.location} onChange={(event) => set('location', event.target.value)} placeholder="Olororo, Ojoo, Ibadan" /></Field>
          <Field title="Starts (Lagos time)"><Input type="datetime-local" value={draft.starts_at} onChange={(event) => set('starts_at', event.target.value)} /></Field>
          <Field title="Ends (Lagos time)"><Input type="datetime-local" value={draft.ends_at} onChange={(event) => set('ends_at', event.target.value)} /></Field>
          <div className="md:col-span-2">
            <span className="block text-sm font-medium">How people can attend</span>
            <ToggleGroup type="multiple" variant="outline" value={draft.attendance_options} onValueChange={(options) => set('attendance_options', options)} aria-label="How people can attend" className="mt-2 justify-start gap-2">{ATTENDANCE.map((option) => <ToggleGroupItem key={option} value={option} className={choice}>{option}</ToggleGroupItem>)}</ToggleGroup>
          </div>
          <div className="md:col-span-2">
            <span className="block text-sm font-medium">Days people choose from (optional)</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {draft.day_options.map((day) => <span key={day} className="flex h-10 items-center gap-1 rounded-md bg-secondary pl-3 pr-1 text-sm font-medium">{day}<Button type="button" variant="ghost" size="icon" onClick={() => set('day_options', draft.day_options.filter((item) => item !== day))} className="size-8" aria-label={`Remove ${day}`}><X /></Button></span>)}
              <Input value={newDay} onChange={(event) => setNewDay(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); const day = newDay.trim(); if (day && !draft.day_options.includes(day)) set('day_options', [...draft.day_options, day]); setNewDay(''); } }} className="w-40" placeholder="Tue 19 + Enter" />
            </div>
          </div>
        </Card>
        <div className="grid content-start gap-4">
          <Card className="p-5"><Field title="Event photo"><ImageInput value={draft.image} onChange={(url) => set('image', url)} aspect="aspect-video" /></Field></Card>
          <Card className="p-5 grid gap-5">
            <SwitchRow checked={draft.registration_open} onChange={(value) => set('registration_open', value)} label="Registration open" hint="People can register from the website." />
            <SwitchRow checked={draft.is_featured} onChange={(value) => set('is_featured', value)} label="Featured on landing page" hint="Up to 6 featured events show on the home page." />
            <Field title="Order (lower shows first)"><Input type="number" min="0" value={draft.sort_order} onChange={(event) => set('sort_order', Number(event.target.value))} /></Field>
          </Card>
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editingSlug ? 'Save event' : 'Create event'}</Button>
        </div>
      </div>
    </form>
  );
}

/** Admin list of all events with create / edit / delete. */
export default function EventsManager({ onManageContent }: { onManageContent: () => void }) {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminEvent | 'new' | null>(null);

  const load = async () => {
    try { setEvents((await api('/admin/events')).events); } catch (error) { toast.error(errorMessage(error, 'Could not load events.')); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const upcoming = (event: AdminEvent) => Boolean(event.starts_at && Date.parse(event.ends_at ?? event.starts_at) >= Date.now());
  const table = useClientTable(events, {
    search: (event) => `${event.title} ${event.short_name} ${event.location ?? ''} ${event.date_label}`,
    filters: {
      registration: (event, value) => (value === 'open') === event.registration_open,
      featured: (event, value) => (value === 'yes') === event.is_featured,
      timing: (event, value) => value === 'upcoming' ? upcoming(event) : value === 'past' ? Boolean(event.starts_at) && !upcoming(event) : !event.starts_at,
    },
    date: (event) => event.starts_at,
    pageSize: 10,
  });

  const quickUpdate = async (event: AdminEvent, patch: Partial<Draft>) => {
    try {
      const draft = { ...toDraft(event), ...patch };
      await api(`/admin/events/${event.slug}`, { method: 'PATCH', body: JSON.stringify({ ...draft, starts_at: fromLagosInput(draft.starts_at), ends_at: fromLagosInput(draft.ends_at), summary: draft.summary || null, description: draft.description || null, location: draft.location || null, image: draft.image || null }) });
      toast.success(`${event.short_name} updated.`);
      await load();
    } catch (error) { toast.error(errorMessage(error, 'Could not update the event.')); }
  };

  const remove = async (event: AdminEvent) => {
    if (!(await confirmAction({ title: `Delete ${event.short_name}?`, description: 'This cannot be undone.', action: 'Delete event' }))) return;
    try { await api(`/admin/events/${event.slug}`, { method: 'DELETE' }); toast.success(`${event.short_name} deleted.`); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not delete the event.')); }
  };

  const copyMagicLink = async (event: AdminEvent) => {
    const link = `${eventPageUrl(event.slug)}#register`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success(`Registration link for ${event.short_name} copied.`);
    } catch {
      toast.error('Could not copy the registration link.');
    }
  };

  const columns: Column<AdminEvent>[] = [
    { key: 'event', header: 'Event', cell: (event) => <div className="flex min-w-0 items-center gap-3"><EventThumb image={event.image} className="hidden h-11 w-14 sm:block" /><span className="min-w-0 max-w-[340px]"><strong className="block truncate font-medium">{event.short_name}</strong><span className="block truncate text-muted-foreground">{event.title}</span></span></div> },
    { key: 'date', header: 'Date', cell: (event) => <span className="whitespace-nowrap">{event.date_label}</span> },
    { key: 'people', header: 'Registered', cell: (event) => <span className="tabular-nums">{event.registrations_count}</span> },
    { key: 'open', header: 'Registration', cell: (event) => <span className="flex items-center gap-2.5" onClick={(click) => click.stopPropagation()}><Switch checked={event.registration_open} onCheckedChange={(registration_open) => void quickUpdate(event, { registration_open })} aria-label={`Registration for ${event.short_name}`} /><span className="text-muted-foreground">{event.registration_open ? 'Open' : 'Closed'}</span></span> },
    { key: 'featured', header: 'On home page', cell: (event) => <span className="flex" onClick={(click) => click.stopPropagation()}><Switch checked={event.is_featured} onCheckedChange={(is_featured) => void quickUpdate(event, { is_featured })} aria-label={`Show ${event.short_name} on the home page`} /></span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (event) => (
      <div className="flex justify-end gap-1.5" onClick={(click) => click.stopPropagation()}>
        <Button variant="outline" size="sm" onClick={() => void copyMagicLink(event)}>Copy link</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-9" aria-label={`More for ${event.short_name}`}><Ellipsis /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setEditing(event)}>Edit</DropdownMenuItem>
            <DropdownMenuItem asChild><a href={`/events/${event.slug}`} target="_blank" rel="noreferrer">View page</a></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void remove(event)} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    ) },
  ];

  if (editing) return <EventForm key={editing === 'new' ? 'new' : editing.slug} initial={editing === 'new' ? emptyDraft : toDraft(editing)} editingSlug={editing === 'new' ? null : editing.slug} onCancel={() => setEditing(null)} onDone={async () => { setEditing(null); await load(); }} />;
  if (loading) return <Skeleton className="h-64" />;

  return (
    <div className="grid grid-cols-1 gap-4">
      <StatusTabs options={[{ value: '', label: 'All' }, { value: 'open', label: 'Registration open' }, { value: 'closed', label: 'Closed' }]} value={table.values.registration ?? ''} onChange={(value) => table.setFilter('registration', value)} counts={{ '': events.length, open: events.filter((event) => event.registration_open).length, closed: events.filter((event) => !event.registration_open).length }} />
      <TableToolbar
        query={table.query} onQuery={table.setQuery} placeholder="Search events"
        filters={[{ key: 'timing', label: 'When', options: [{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'tba', label: 'Date TBA' }] }, { key: 'featured', label: 'Featured', options: [{ value: 'yes', label: 'Featured' }, { value: 'no', label: 'Not featured' }] }]}
        values={table.values} onFilter={table.setFilter} dateRange={table.range} onDateRange={table.setRange} dateLabel="Starts" onReset={table.reset}
        actions={<><Button type="button" onClick={onManageContent} variant="outline">Programme, live & hotels</Button><Button type="button" onClick={() => setEditing('new')}><Plus />New event</Button></>}
      />
      <DataTable columns={columns} rows={table.shown} rowKey={(event) => event.slug} onRowClick={setEditing} empty="No events match." />
      <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      <p className="text-sm text-muted-foreground">Events with registrations can’t be deleted; close registration instead.</p>
    </div>
  );
}

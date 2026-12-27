'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, ImageInput, card, input } from './adminUi';
import { useEventOptions } from './PeopleViews';
import { Badge, DataTable, Modal, Pagination, StatusBadge, StatusTabs, TableToolbar, dangerButton, formatDate, primaryButton, secondaryButton, useClientTable, type Column } from './table';
import { Combobox } from '@/components/ui/combobox';
import { confirmAction } from '../../lib/confirm';

/* ----------------------------------------------------------------- Partners */

export const PARTNER_TIERS = ['Headline', 'Gold', 'Silver', 'Partner', 'Media partner', 'Supporter'];

export type Partner = {
  id: number; event: { slug: string; short_name: string } | null; partner_inquiry_id: number | null; name: string; tier: string; logo: string | null; logo_url: string | null;
  website: string | null; description: string | null; contact_email: string | null; is_published: boolean; sort_order: number; created_at: string | null;
};
export type PartnerDraft = Partial<Pick<Partner, 'name' | 'contact_email' | 'description' | 'partner_inquiry_id'>>;

/** Create or edit a partner. `draft` pre-fills a new one (e.g. from an enquiry). */
export function PartnerForm({ partner, draft, onClose, onSaved }: { partner: Partner | null; draft?: PartnerDraft; onClose: () => void; onSaved: () => Promise<void> | void }) {
  const events = useEventOptions();
  const [form, setForm] = useState({
    event: partner?.event?.slug ?? '', name: partner?.name ?? draft?.name ?? '', tier: partner?.tier ?? 'Partner', logo: partner?.logo ?? '', website: partner?.website ?? '',
    description: partner?.description ?? draft?.description ?? '', contact_email: partner?.contact_email ?? draft?.contact_email ?? '', is_published: partner?.is_published ?? true, sort_order: String(partner?.sort_order ?? 0),
  });
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const body = { ...form, event: form.event || null, logo: form.logo || null, website: form.website || null, description: form.description || null, contact_email: form.contact_email || null, sort_order: Number(form.sort_order) || 0, ...(partner ? {} : { partner_inquiry_id: draft?.partner_inquiry_id ?? null }) };
      const data = await api(partner ? `/admin/partners/${partner.id}` : '/admin/partners', { method: partner ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      toast.success(data.message);
      await onSaved();
      onClose();
    } catch (error) { toast.error(errorMessage(error, 'Could not save the partner.')); } finally { setSaving(false); }
  };

  return (
    <Modal title={partner ? `Edit ${partner.name}` : 'New partner'} subtitle={draft?.partner_inquiry_id ? 'From a partner enquiry. The enquiry is closed once saved.' : 'Shown in the partners section of the event page.'} onClose={onClose} size="lg" footer={<><button type="button" onClick={onClose} className={secondaryButton}>Cancel</button><button type="submit" form="partner-form" disabled={saving} className={primaryButton}>{saving ? 'Saving…' : 'Save partner'}</button></>}>
      <form id="partner-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div><span className="mb-1.5 block text-xs font-bold uppercase tracking-[.08em] text-ink/50">Logo</span><ImageInput value={form.logo} onChange={(logo) => setForm({ ...form, logo })} showUrl={false} /></div>
        <div className="grid content-start gap-4">
          <Field title="Name"><input required maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={input} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field title="Event"><Combobox value={form.event} onValueChange={(event) => setForm({ ...form, event })} options={[{ value: '', label: 'All events' }, ...events.map((item) => ({ value: item.slug, label: item.short_name }))]} searchPlaceholder="Search events" className={input} /></Field>
            <Field title="Tier"><Combobox value={form.tier} onValueChange={(tier) => setForm({ ...form, tier })} options={PARTNER_TIERS} className={input} /></Field>
          </div>
        </div>
        <Field title="Website (optional)" className="sm:col-span-2"><input type="url" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} className={input} placeholder="https://" /></Field>
        <Field title="Short description (optional)" className="sm:col-span-2"><textarea maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={`${input} min-h-20`} /></Field>
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_120px]">
          <Field title="Contact email (admin only)"><input type="email" value={form.contact_email} onChange={(event) => setForm({ ...form, contact_email: event.target.value })} className={input} /></Field>
          <Field title="Order"><input type="number" min="0" value={form.sort_order} onChange={(event) => setForm({ ...form, sort_order: event.target.value })} className={input} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })} className="h-4 w-4" />Show on the event page</label>
      </form>
    </Modal>
  );
}

export function PartnersView() {
  const events = useEventOptions();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partner | 'new' | null>(null);

  const load = useCallback(async () => {
    try { setPartners((await api('/admin/partners')).partners); } catch (error) { toast.error(errorMessage(error, 'Could not load partners.')); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const table = useClientTable(partners, { search: (item) => `${item.name} ${item.tier} ${item.website ?? ''} ${item.contact_email ?? ''}`, filters: { event: (item, value) => value === 'all' ? item.event === null : item.event?.slug === value, tier: (item, value) => item.tier === value }, date: (item) => item.created_at });

  const remove = async (partner: Partner) => {
    if (!(await confirmAction({ title: `Remove ${partner.name}?`, action: 'Remove partner' }))) return;
    try { const data = await api(`/admin/partners/${partner.id}`, { method: 'DELETE' }); toast.success(data.message); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not remove the partner.')); }
  };

  const columns: Column<Partner>[] = [
    { key: 'name', header: 'Partner', cell: (item) => <div className="flex min-w-0 items-center gap-3">{item.logo_url ? <img src={item.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-[#f4f5f7] object-contain" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#f4f5f7] text-sm font-bold text-ink/40">{item.name.slice(0, 1)}</span>}<span className="min-w-0"><strong className="block truncate">{item.name}</strong>{item.website && <span className="block truncate text-xs text-ink/50">{item.website.replace(/^https?:\/\//, '')}</span>}</span></div> },
    { key: 'tier', header: 'Tier', cell: (item) => <Badge tone={item.tier === 'Headline' || item.tier === 'Gold' ? 'amber' : 'blue'}>{item.tier}</Badge> },
    { key: 'event', header: 'Event', cell: (item) => <span className="text-ink/70">{item.event?.short_name ?? 'All events'}</span> },
    { key: 'shown', header: 'On site', cell: (item) => item.is_published ? <Badge tone="green">Shown</Badge> : <Badge>Hidden</Badge> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (item) => <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setEditing(item)} className="rounded-full border border-ink/15 px-3 py-1 text-xs font-bold">Edit</button><button type="button" onClick={() => void remove(item)} className="rounded-full bg-[#fff0ee] px-3 py-1 text-xs font-bold text-coral">Remove</button></div> },
  ];

  return (
    <div className="grid gap-4">
      <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search partners" filters={[{ key: 'event', label: 'Event', options: [{ value: 'all', label: 'All events (shared)' }, ...events.map((event) => ({ value: event.slug, label: event.short_name }))] }, { key: 'tier', label: 'Tier', options: PARTNER_TIERS.map((tier) => ({ value: tier, label: tier })) }]} values={table.values} onFilter={table.setFilter} dateRange={table.range} onDateRange={table.setRange} dateLabel="Added" onReset={table.reset} actions={<button type="button" onClick={() => setEditing('new')} className={primaryButton}>+ New partner</button>} />
      <DataTable columns={columns} rows={table.shown} rowKey={(item) => item.id} loading={loading} onRowClick={setEditing} empty="No partners yet. Add one, or turn a partner enquiry into a partner." />
      <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      {editing && <PartnerForm partner={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

/* --------------------------------------------------------------- Follow-ups */

type FollowUp = {
  id: number; event: { slug: string; short_name: string }; title: string; body: string; audience: string; channels: ('email' | 'push')[]; trigger: 'now' | 'scheduled' | 'before_event' | 'after_event';
  offset_hours: number; send_at: string | null; due_at: string | null; status: 'scheduled' | 'sending' | 'sent' | 'failed'; sent_at: string | null; recipients: number; error: string | null; created_at: string | null;
};

const AUDIENCES: { value: string; label: string }[] = [
  { value: 'all', label: 'Everyone registered' },
  { value: 'checked_in', label: 'Checked in (attended)' },
  { value: 'not_checked_in', label: 'Not checked in yet' },
  { value: 'onsite', label: 'Attending onsite' },
  { value: 'online', label: 'Attending online' },
  { value: 'accommodation', label: 'Need accommodation' },
  { value: 'members', label: 'MIV members' },
  { value: 'non_members', label: 'Not MIV members' },
];
const audienceLabel = (value: string) => AUDIENCES.find((item) => item.value === value)?.label ?? value;

function whenLabel(item: FollowUp) {
  if (item.status === 'sent') return `Sent ${formatDate(item.sent_at, true)}`;
  if (item.trigger === 'before_event') return `${item.offset_hours}h before start${item.due_at ? ` · ${formatDate(item.due_at, true)}` : ' · needs event date'}`;
  if (item.trigger === 'after_event') return `${item.offset_hours}h after end${item.due_at ? ` · ${formatDate(item.due_at, true)}` : ' · needs event date'}`;
  if (item.trigger === 'scheduled') return `For ${formatDate(item.send_at, true)}`;
  return formatDate(item.created_at, true);
}

const blankFollowUp = (eventSlug = '') => ({ event: eventSlug, title: '', body: '', audience: 'all', channels: ['email', 'push'] as string[], trigger: 'now', offset_hours: '24', send_at: '' });

function FollowUpForm({ followUp, defaultEvent, onClose, onSaved }: { followUp: FollowUp | null; defaultEvent: string; onClose: () => void; onSaved: () => Promise<void> }) {
  const events = useEventOptions();
  const [form, setForm] = useState(() => followUp
    ? { event: followUp.event.slug, title: followUp.title, body: followUp.body, audience: followUp.audience, channels: followUp.channels as string[], trigger: followUp.trigger, offset_hours: String(followUp.offset_hours), send_at: followUp.send_at ? new Date(followUp.send_at).toLocaleString('sv-SE', { timeZone: 'Africa/Lagos' }).slice(0, 16).replace(' ', 'T') : '' }
    : blankFollowUp(defaultEvent));
  const [count, setCount] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!form.event && events[0]) setForm((current) => ({ ...current, event: events[0].slug })); }, [events, form.event]);
  useEffect(() => {
    if (!form.event) return;
    let cancelled = false;
    setCount(null);
    void api(`/admin/follow-ups/audience?event=${encodeURIComponent(form.event)}&audience=${form.audience}`).then((data) => { if (!cancelled) setCount(data.count); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [form.event, form.audience]);

  const toggleChannel = (channel: string) => setForm((current) => ({ ...current, channels: current.channels.includes(channel) ? current.channels.filter((item) => item !== channel) : [...current.channels, channel] }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.trigger === 'now' && !(await confirmAction({ title: `Send “${form.title}” now?`, description: `It goes to ${count ?? 'these'} ${count === 1 ? 'person' : 'people'}.`, action: 'Send now', tone: 'default' }))) return;
    setSaving(true);
    try {
      const body = { ...form, offset_hours: Number(form.offset_hours) || 0, send_at: form.trigger === 'scheduled' && form.send_at ? `${form.send_at}:00+01:00` : null };
      const data = await api(followUp ? `/admin/follow-ups/${followUp.id}` : '/admin/follow-ups', { method: followUp ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      if (data.follow_up?.status === 'failed') toast.error(data.follow_up.error ?? 'Sending failed.', { title: 'Follow-up failed' });
      else toast.success(data.message);
      await onSaved();
      onClose();
    } catch (error) { toast.error(errorMessage(error, 'Could not save the follow-up.')); } finally { setSaving(false); }
  };

  return (
    <Modal title={followUp ? 'Edit follow-up' : 'New follow-up'} subtitle="Goes to each person’s email and/or phone, and their notification bell." onClose={onClose} size="lg" footer={<>
      <span className="mr-auto text-xs text-ink/55">{count === null ? 'Counting…' : <>Reaches <strong className="text-ink">{count}</strong> {count === 1 ? 'person' : 'people'}</>}</span>
      <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
      <button type="submit" form="follow-up-form" disabled={saving || form.channels.length === 0} className={primaryButton}>{saving ? 'Saving…' : form.trigger === 'now' ? 'Send now' : 'Schedule'}</button>
    </>}>
      <form id="follow-up-form" onSubmit={submit} className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field title="Event"><Combobox required value={form.event} onValueChange={(event) => setForm({ ...form, event })} options={events.map((item) => ({ value: item.slug, label: item.short_name }))} searchPlaceholder="Search events" className={input} /></Field>
          <Field title="Who"><Combobox value={form.audience} onValueChange={(audience) => setForm({ ...form, audience })} options={AUDIENCES} className={input} /></Field>
        </div>
        <Field title="Title"><input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={input} placeholder="See you tomorrow, {name}" /></Field>
        <Field title="Message"><textarea required maxLength={5000} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} className={`${input} min-h-36`} /></Field>
        <p className="-mt-2 text-xs text-ink/50">Personalise with <code>{'{name}'}</code>, <code>{'{ticket}'}</code> and <code>{'{event}'}</code>. Push messages are shared, so there <code>{'{name}'}</code> reads “friend”.</p>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-xs font-bold uppercase tracking-[.08em] text-ink/50">Send by</legend>
          <div className="flex flex-wrap gap-2">
            {[{ value: 'email', label: 'Email' }, { value: 'push', label: 'Push notification' }].map((channel) => <label key={channel.value} className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ring-1 ${form.channels.includes(channel.value) ? 'bg-[#e7f1fa] text-[#0b4779] ring-[#1469a9]/40' : 'bg-white ring-ink/15'}`}><input type="checkbox" checked={form.channels.includes(channel.value)} onChange={() => toggleChannel(channel.value)} className="h-4 w-4" />{channel.label}</label>)}
          </div>
          {form.channels.length === 0 && <p className="text-xs text-coral">Choose email, push or both.</p>}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field title="When"><Combobox value={form.trigger} onValueChange={(trigger) => setForm({ ...form, trigger: trigger as FollowUp['trigger'] })} options={[{ value: 'now', label: 'Send now' }, { value: 'scheduled', label: 'At a set time' }, { value: 'before_event', label: 'Before the event starts' }, { value: 'after_event', label: 'After the event ends' }]} className={input} /></Field>
          {form.trigger === 'scheduled' && <Field title="Send at (Lagos time)"><input required type="datetime-local" value={form.send_at} onChange={(event) => setForm({ ...form, send_at: event.target.value })} className={input} /></Field>}
          {(form.trigger === 'before_event' || form.trigger === 'after_event') && <Field title={form.trigger === 'before_event' ? 'Hours before start' : 'Hours after end'}><input required type="number" min="0" max="2160" value={form.offset_hours} onChange={(event) => setForm({ ...form, offset_hours: event.target.value })} className={input} /></Field>}
        </div>
      </form>
    </Modal>
  );
}

export function FollowUpsView() {
  const events = useEventOptions();
  const [eventSlug, setEventSlug] = useState('');
  const [items, setItems] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FollowUp | 'new' | null>(null);
  const [reading, setReading] = useState<FollowUp | null>(null);

  const load = useCallback(async () => {
    try { setItems((await api(`/admin/follow-ups${eventSlug ? `?event=${eventSlug}` : ''}`)).follow_ups); } catch (error) { toast.error(errorMessage(error, 'Could not load follow-ups.')); } finally { setLoading(false); }
  }, [eventSlug]);
  useEffect(() => { void load(); }, [load]);

  const table = useClientTable(items, { search: (item) => `${item.title} ${item.body}`, filters: { status: (item, value) => item.status === value, audience: (item, value) => item.audience === value }, date: (item) => item.due_at ?? item.created_at });
  const counts = items.reduce<Record<string, number>>((result, item) => ({ ...result, [item.status]: (result[item.status] ?? 0) + 1 }), { '': items.length });

  const automatic = async () => {
    if (!eventSlug) return;
    try { const data = await api(`/admin/events/${eventSlug}/follow-ups/automatic`, { method: 'POST' }); toast.success(data.message); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not set up automatic follow-ups.')); }
  };
  const retry = async (item: FollowUp) => {
    try { const data = await api(`/admin/follow-ups/${item.id}/retry`, { method: 'POST' }); toast.info(data.message); setReading(null); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not retry.')); }
  };
  const remove = async (item: FollowUp) => {
    if (!(await confirmAction({ title: `Delete “${item.title}”?`, description: item.status === 'sent' ? 'Messages already sent cannot be recalled.' : undefined, action: 'Delete follow-up' }))) return;
    try { await api(`/admin/follow-ups/${item.id}`, { method: 'DELETE' }); toast.success('Follow-up deleted.'); setReading(null); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not delete.')); }
  };

  const columns: Column<FollowUp>[] = [
    { key: 'title', header: 'Follow-up', cell: (item) => <div className="min-w-0 max-w-[380px]"><strong className="block truncate">{item.title}</strong><span className="block truncate text-xs text-ink/50">{item.event.short_name} · {audienceLabel(item.audience)}</span></div> },
    { key: 'channels', header: 'By', cell: (item) => <div className="flex gap-1">{item.channels.map((channel) => <Badge key={channel} tone="blue">{channel === 'push' ? 'Push' : 'Email'}</Badge>)}</div> },
    { key: 'when', header: 'When', cell: (item) => <span className="whitespace-nowrap text-xs text-ink/60">{whenLabel(item)}</span> },
    { key: 'status', header: 'Status', cell: (item) => <span className="flex items-center gap-1.5"><StatusBadge status={item.status} />{item.status === 'sent' && <span className="text-xs text-ink/50">{item.recipients}</span>}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (item) => <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>{item.status === 'scheduled' && <button type="button" onClick={() => setEditing(item)} className="rounded-full border border-ink/15 px-3 py-1 text-xs font-bold">Edit</button>}{item.status === 'failed' && <button type="button" onClick={() => void retry(item)} className="rounded-full bg-[#03284a] px-3 py-1 text-xs font-bold text-white">Retry</button>}<button type="button" onClick={() => void remove(item)} className="rounded-full bg-[#fff0ee] px-3 py-1 text-xs font-bold text-coral">Delete</button></div> },
  ];

  return (
    <div className="grid gap-4">
      <div className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
        <p className="text-sm text-ink/60">Email or push participants of an event: everyone, people who attended, those still to arrive, members… Automatic follow-ups send a reminder the day before and a thank-you after the event.</p>
        <div className="flex shrink-0 gap-2">
          <Combobox value={eventSlug} onValueChange={(slug) => { setEventSlug(slug); setLoading(true); }} options={[{ value: '', label: 'All events' }, ...events.map((item) => ({ value: item.slug, label: item.short_name }))]} searchPlaceholder="Search events" className={`${input} sm:w-52`} aria-label="Event" />
          <button type="button" disabled={!eventSlug} onClick={() => void automatic()} className={secondaryButton} title={eventSlug ? '' : 'Choose an event first'}>Set up automatic</button>
        </div>
      </div>
      <StatusTabs options={[{ value: '', label: 'All' }, { value: 'scheduled', label: 'Scheduled' }, { value: 'sent', label: 'Sent' }, { value: 'failed', label: 'Failed' }]} value={table.values.status ?? ''} onChange={(value) => table.setFilter('status', value)} counts={counts} />
      <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search title or message" filters={[{ key: 'audience', label: 'Audience', options: AUDIENCES }]} values={table.values} onFilter={table.setFilter} dateRange={table.range} onDateRange={table.setRange} onReset={table.reset} actions={<button type="button" onClick={() => setEditing('new')} className={primaryButton}>+ New follow-up</button>} />
      <DataTable columns={columns} rows={table.shown} rowKey={(item) => item.id} loading={loading} onRowClick={setReading} empty="No follow-ups yet." />
      <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      {editing && <FollowUpForm followUp={editing === 'new' ? null : editing} defaultEvent={eventSlug} onClose={() => setEditing(null)} onSaved={load} />}
      {reading && (
        <Modal title={reading.title} subtitle={`${reading.event.short_name} · ${audienceLabel(reading.audience)} · ${whenLabel(reading)}`} onClose={() => setReading(null)} footer={<><StatusBadge status={reading.status} /><span className="flex-1" />{reading.status === 'failed' && <button type="button" onClick={() => void retry(reading)} className={primaryButton}>Retry</button>}<button type="button" onClick={() => void remove(reading)} className={dangerButton}>Delete</button></>}>
          <p className="whitespace-pre-line text-sm leading-7 text-ink/80">{reading.body}</p>
          {reading.error && <p className="mt-4 rounded-xl bg-[#fff0ee] p-3 text-xs text-coral">{reading.error}</p>}
        </Modal>
      )}
    </div>
  );
}

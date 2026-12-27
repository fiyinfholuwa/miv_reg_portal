'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, BadgeCheck } from 'lucide-react';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, PasswordInput, choice, input } from './adminUi';
import { Badge, DataTable, Modal, Pagination, StatusBadge, StatusTabs, TableToolbar, formatDate, useClientTable, type Column } from './table';
import { Combobox } from '@/components/ui/combobox';
import { confirmAction } from '../../lib/confirm';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

type EventOption = { id?: number; slug: string; short_name: string };
type RegistrantEvent = { registration_id: number; slug: string; short_name: string; ticket_code: string; attendance_mode: string | null; needs_accommodation?: boolean; accommodation_type?: 'free' | 'paid' | null; is_miv_member?: boolean | null; team: string | null; checked_in_at: string | null };
type Registrant = { id: number; name: string; email: string; phone: string | null; role: string | null; church: string | null; state_country: string | null; is_miv_member: boolean | null; approval_status: string; verified: boolean; verified_at: string | null; created_at: string | null; events: RegistrantEvent[] };
type Meta = { page: number; last_page: number; per_page: number; total: number };

const ROLES = ['Delegate', 'Minister', 'Leader', 'International delegate', 'MIV Member', 'Guest'];
const STATUSES = [{ value: '', label: 'All' }, { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }];

export function useEventOptions() {
  const [events, setEvents] = useState<EventOption[]>([]);
  useEffect(() => { void api('/admin/events').then((data) => setEvents(data.events.map((event: EventOption) => ({ id: event.id, slug: event.slug, short_name: event.short_name })))).catch(() => undefined); }, []);
  return events;
}

/* ------------------------------------------------------------ Registrants */

function EmailBadge({ verified }: { verified: boolean }) {
  return verified ? <Badge tone="green">Email verified</Badge> : <Badge tone="amber">Email not verified</Badge>;
}

/** Permanent delete: the admin re-enters their own password to confirm. */
function DeleteRegistrants({ people, onClose, onDeleted }: { people: { id: number; name: string }[]; onClose: () => void; onDeleted: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDeleting(true);
    try {
      const data = await api('/admin/registrants/delete', { method: 'POST', body: JSON.stringify({ ids: people.map((person) => person.id), password }) });
      toast.success(data.message);
      await onDeleted();
      onClose();
    } catch (error) { toast.error(errorMessage(error, 'Could not delete.')); } finally { setDeleting(false); }
  };
  const who = people.length === 1 ? people[0].name : `${people.length} registrants`;
  return (
    <Modal title={`Delete ${who}?`} subtitle="This cannot be undone." onClose={onClose} size="sm" footer={<><Button type="button" onClick={onClose} variant="outline">Cancel</Button><Button type="submit" form="delete-registrants" disabled={deleting || !password} variant="destructive">{deleting ? 'Deleting…' : 'Delete permanently'}</Button></>}>
      <form id="delete-registrants" onSubmit={submit} className="grid gap-4">
        <p className="text-sm leading-6 text-muted-foreground">Their account, event registrations, tickets, attendance, team places, orders and testimonies are removed for good.{people.length > 1 && <> <strong className="font-semibold">{people.slice(0, 5).map((person) => person.name).join(', ')}{people.length > 5 ? ` and ${people.length - 5} more` : ''}</strong>.</>}</p>
        <Field title="Your admin password"><PasswordInput required autoFocus autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
      </form>
    </Modal>
  );
}

function RegistrantDetail({ person, onClose, onReview, onResend, onDelete, readOnly = false }: { person: Registrant; onClose: () => void; onReview: (ids: number[], status: string) => Promise<void>; onResend: (person: Registrant) => Promise<void>; onDelete?: () => void; readOnly?: boolean }) {
  const [sending, setSending] = useState(false);
  return (
    <Modal title={person.name} subtitle={person.email} onClose={onClose} size="lg" footer={readOnly ? undefined : <>
      {onDelete && <Button type="button" onClick={onDelete} variant="ghost" size="sm" className="mr-auto text-destructive hover:text-destructive">Delete registrant</Button>}
      {person.approval_status !== 'rejected' && <Button type="button" onClick={() => void onReview([person.id], 'rejected').then(onClose)} variant="ghost" className="text-destructive hover:text-destructive">Reject</Button>}
      {person.approval_status !== 'approved' && <Button type="button" onClick={() => void onReview([person.id], 'approved').then(onClose)}>Approve</Button>}
    </>}>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[['Status', <StatusBadge key="s" status={person.approval_status} />], ['Phone', person.phone ?? '—'], ['Attends as', person.role ?? '—'], ['Church / ministry', person.church ?? '—'], ['State / country', person.state_country ?? '—'], ['MIV member', person.is_miv_member === null ? '—' : person.is_miv_member ? 'Yes' : 'No'], ['Registered', formatDate(person.created_at, true)]].map(([label, value]) => <div key={String(label)} className="rounded-md border p-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="m-0 mt-1 text-sm font-semibold">{value}</dd></div>)}
      </dl>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
        <div><EmailBadge verified={person.verified} /><p className="mt-1 text-sm text-muted-foreground">{person.verified ? `Confirmed ${formatDate(person.verified_at, true)}` : 'They have not entered the code or clicked the link we emailed. They cannot sign in until they do.'}</p></div>
        {!person.verified && !readOnly && <Button type="button" disabled={sending} onClick={() => { setSending(true); void onResend(person).finally(() => setSending(false)); }} variant="outline">{sending ? 'Sending…' : 'Resend verification email'}</Button>}
      </div>
      <h3 className="mt-5 text-base font-semibold">Events</h3>
      <div className="mt-2 grid gap-2">
        {person.events.length === 0 && <p className="text-sm text-muted-foreground">Not registered for any event yet.</p>}
        {person.events.map((event) => <div key={event.registration_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"><span><strong className="font-semibold">{event.short_name}</strong> <span className="font-mono text-[13px] text-muted-foreground">{event.ticket_code}</span></span><span className="flex flex-wrap gap-1.5">{event.attendance_mode && <Badge>{event.attendance_mode}</Badge>}{event.needs_accommodation && <Badge tone="amber">Needs accommodation{event.accommodation_type ? `, ${event.accommodation_type}` : ''}</Badge>}{event.team && <Badge tone="blue">{event.team}</Badge>}{event.checked_in_at ? <Badge tone="green">Checked in</Badge> : <Badge>Not checked in</Badge>}</span></div>)}
      </div>
    </Modal>
  );
}

/**
 * Registrants list. `accommodation` mode is the read-only list for the
 * accommodation team: only people who asked for a room, no approvals.
 */
export function RegistrantsView({ accommodation = false, canDelete = false }: { accommodation?: boolean; canDelete?: boolean }) {
  const events = useEventOptions();
  const [rows, setRows] = useState<Registrant[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, last_page: 1, per_page: 15, total: 0 });
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const initialFilters: Record<string, string> = accommodation ? { status: '', accommodation: '1' } : { status: '' };
  const [filters, setFilters] = useState<Record<string, string>>(initialFilters);
  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(15);
  const [selected, setSelected] = useState<number[]>([]);
  const [viewing, setViewing] = useState<Registrant | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string }[] | null>(null);

  useEffect(() => { const timer = window.setTimeout(() => setDebounced(query), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => { setPage(1); setSelected([]); }, [debounced, filters, range, perPage]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (debounced) params.set('search', debounced);
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    try {
      const data = await api(`/admin/registrants?${params.toString()}`);
      setRows(data.data); setMeta(data.meta); setCounts({ ...data.counts, '': data.counts.all ?? 0 });
    } catch (error) { toast.error(errorMessage(error, 'Could not load registrants.')); } finally { setLoading(false); }
  }, [page, perPage, debounced, filters, range]);

  useEffect(() => { void load(); }, [load]);

  const review = async (ids: number[], status: string) => {
    try {
      const data = await api('/admin/registrants/review', { method: 'PATCH', body: JSON.stringify({ ids, status }) });
      toast.success(data.message);
      setSelected([]);
      await load();
    } catch (error) { toast.error(errorMessage(error, 'Could not update registrants.')); }
  };

  const resend = async (person: Registrant) => {
    try { const data = await api(`/admin/registrants/${person.id}/resend-verification`, { method: 'POST' }); toast.success(data.message); } catch (error) { toast.error(errorMessage(error, 'Could not send the email.')); }
  };

  const allSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id));
  const roomEvents = (row: Registrant) => row.events.filter((event) => event.needs_accommodation && (!filters.event || event.slug === filters.event));
  const accommodationColumns: Column<Registrant>[] = [
    { key: 'name', header: 'Name', cell: (row) => <div className="min-w-0"><strong className="font-medium block truncate">{row.name}</strong><span className="block truncate text-[13px] text-muted-foreground">{row.email}</span></div> },
    { key: 'phone', header: 'Phone', cell: (row) => row.phone ? <a href={`tel:${row.phone}`} onClick={(event) => event.stopPropagation()} className="text-primary underline-offset-4 hover:underline">{row.phone}</a> : <span className="text-muted-foreground">—</span> },
    { key: 'from', header: 'From', cell: (row) => <span className="text-muted-foreground">{row.state_country ?? '—'}</span> },
    { key: 'events', header: 'Room needed for', cell: (row) => <div className="flex flex-wrap justify-end gap-1 md:justify-start">{roomEvents(row).map((event) => <Badge key={event.registration_id} tone="blue">{event.short_name}</Badge>)}</div> },
    { key: 'type', header: 'Free / paid', cell: (row) => <div className="flex flex-wrap justify-end gap-1 md:justify-start">{[...new Set(roomEvents(row).map((event) => event.accommodation_type ?? 'Not chosen'))].map((type) => <Badge key={type} tone={type === 'paid' ? 'navy' : type === 'free' ? 'green' : 'grey'}>{type.charAt(0).toUpperCase() + type.slice(1)}</Badge>)}</div> },
    { key: 'checked', header: 'Arrived', cell: (row) => roomEvents(row).some((event) => event.checked_in_at) ? <Badge tone="green">Checked in</Badge> : <Badge>Not yet</Badge> },
  ];
  const columns: Column<Registrant>[] = accommodation ? accommodationColumns : [
    { key: 'select', header: <Checkbox checked={allSelected} onCheckedChange={() => setSelected(allSelected ? [] : rows.map((row) => row.id))} aria-label="Select all on this page" />, cell: (row) => <Checkbox checked={selected.includes(row.id)} onClick={(event) => event.stopPropagation()} onCheckedChange={() => setSelected((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])} aria-label={`Select ${row.name}`} />, className: 'w-10' },
    { key: 'name', header: 'Name', cell: (row) => <div className="min-w-0"><strong className="font-medium block truncate">{row.name}</strong><span className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><span className="truncate">{row.email}</span>{row.verified ? <span title={`Email verified ${formatDate(row.verified_at)}`} className="shrink-0 text-[#1f6b3b]"><BadgeCheck aria-label="Email verified" className="size-4" /></span> : <Badge tone="amber">Not verified</Badge>}</span></div> },
    { key: 'role', header: 'Attends as', cell: (row) => <span className="text-muted-foreground">{row.role ?? '—'}</span> },
    { key: 'events', header: 'Events', cell: (row) => <div className="flex flex-wrap justify-end gap-1 md:justify-start">{row.events.length ? row.events.map((event) => <Badge key={event.registration_id} tone="blue">{event.short_name}</Badge>) : <span className="text-[13px] text-muted-foreground">None</span>}</div> },
    { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={row.approval_status} /> },
    { key: 'date', header: 'Registered', cell: (row) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(row.created_at)}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (row) => <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
      {row.approval_status !== 'approved' && <Button type="button" onClick={() => void review([row.id], 'approved')} variant="outline" size="sm">Approve</Button>}
      {row.approval_status !== 'rejected' && <Button type="button" onClick={() => void review([row.id], 'rejected')} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Reject</Button>}
    </div> },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {accommodation
          ? <p className="text-sm text-muted-foreground"><strong className="font-medium  text-foreground">{meta.total}</strong> {meta.total === 1 ? 'person needs' : 'people need'} accommodation{filters.event ? ` for ${events.find((event) => event.slug === filters.event)?.short_name ?? 'this event'}` : ''}.</p>
          : <StatusTabs options={STATUSES} value={filters.status ?? ''} onChange={(status) => setFilters((current) => ({ ...current, status }))} counts={counts} />}
        <div className={cn(accommodation && 'hidden')}>
          <ToggleGroup type="single" variant="outline" value={filters.verified ?? ''} onValueChange={(verified) => setFilters((current) => ({ ...current, verified }))} aria-label="Email verification" className="gap-2"><ToggleGroupItem value="yes" className={cn(choice, 'h-9 px-3')}>{counts.verified ?? 0} verified</ToggleGroupItem><ToggleGroupItem value="no" className={cn(choice, 'h-9 px-3')}>{counts.unverified ?? 0} not verified</ToggleGroupItem></ToggleGroup>
        </div>
      </div>
      <TableToolbar
        query={query} onQuery={setQuery} placeholder="Name, email, phone, church or ticket code"
        filters={[...(accommodation ? [] : [{ key: 'verified', label: 'Email', options: [{ value: 'yes', label: 'Verified' }, { value: 'no', label: 'Not verified' }] }]), { key: 'event', label: 'Event', options: events.map((event) => ({ value: event.slug, label: event.short_name })) }, { key: 'role', label: 'Attends as', options: ROLES.map((role) => ({ value: role, label: role })) }]}
        values={filters} onFilter={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
        dateRange={range} onDateRange={setRange} dateLabel="Registered"
        onReset={() => { setQuery(''); setFilters(initialFilters); setRange({ from: '', to: '' }); }}
      />
      {selected.length > 0 && !accommodation && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-accent px-5 py-2.5 text-sm font-medium">
          <span>{selected.length} selected</span>
          <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => void review(selected, 'approved')} size="sm">Approve selected</Button><Button type="button" onClick={() => void review(selected, 'rejected')} variant="outline" size="sm">Reject selected</Button>{canDelete && <Button type="button" onClick={() => setDeleting(rows.filter((row) => selected.includes(row.id)).map((row) => ({ id: row.id, name: row.name })))} variant="destructive" size="sm">Delete selected</Button>}<Button type="button" onClick={() => setSelected([])} variant="ghost" size="sm">Clear</Button></div>
        </div>
      )}
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} loading={loading && rows.length === 0} onRowClick={setViewing} empty={accommodation ? 'No one has asked for accommodation yet.' : 'No registrants match.'} />
      <Pagination page={meta.page} pages={meta.last_page} total={meta.total} pageSize={meta.per_page} onPage={setPage} onPageSize={setPerPage} />
      {viewing && <RegistrantDetail person={viewing} onClose={() => setViewing(null)} onReview={review} onResend={resend} readOnly={accommodation} onDelete={canDelete ? () => setDeleting([{ id: viewing.id, name: viewing.name }]) : undefined} />}
      {deleting && <DeleteRegistrants people={deleting} onClose={() => setDeleting(null)} onDeleted={async () => { setViewing(null); setSelected([]); await load(); }} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Teams */

type Team = { id: number; name: string; code: string; event: EventOption; leader: { id: number; name: string; email: string } | null; capacity: number | null; members_count: number; notes: string | null; created_at: string | null };
type Member = { registration_id: number; user_id: number; name: string; email: string; phone: string | null; church: string | null; ticket_code: string; attendance_mode: string | null };

function TeamForm({ team, events, eventSlug, onClose, onSaved }: { team: Team | null; events: EventOption[]; eventSlug: string; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ event: team?.event.slug ?? eventSlug ?? events[0]?.slug ?? '', name: team?.name ?? '', capacity: team?.capacity ? String(team.capacity) : '', notes: team?.notes ?? '', leader_id: team?.leader?.id ?? null as number | null });
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const body = { name: form.name, capacity: form.capacity ? Number(form.capacity) : null, notes: form.notes || null, leader_id: form.leader_id, ...(team ? {} : { event: form.event }) };
      const data = await api(team ? `/admin/teams/${team.id}` : '/admin/teams', { method: team ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      toast.success(data.message);
      await onSaved();
      onClose();
    } catch (error) { toast.error(errorMessage(error, 'Could not save the team.')); } finally { setSaving(false); }
  };
  return (
    <Modal title={team ? `Edit ${team.name}` : 'New team'} subtitle={team ? `Code ${team.code}` : 'A join code is created automatically.'} onClose={onClose} footer={<><Button type="button" onClick={onClose} variant="outline">Cancel</Button><Button type="submit" form="team-form" disabled={saving}>{saving ? 'Saving…' : team ? 'Save team' : 'Create team'}</Button></>}>
      <form id="team-form" onSubmit={submit} className="grid gap-4">
        {!team && <Field title="Event"><Combobox required value={form.event} onValueChange={(event) => setForm({ ...form, event })} options={events.map((item) => ({ value: item.slug, label: item.short_name }))} searchPlaceholder="Search events" className={input} /></Field>}
        <Field title="Team name"><Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Redemption Faith Church, Ibadan" /></Field>
        <Field title="Maximum members (optional)"><Input type="number" min="1" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></Field>
        <Field title="Notes for members (optional)"><Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="min-h-20" placeholder="Meeting point, bus time…" /></Field>
        {team && <p className="text-sm text-muted-foreground">Choose a leader from the members list (open Members, then Make leader).</p>}
      </form>
    </Modal>
  );
}

function TeamMembers({ team, onClose, onChanged }: { team: Team; onClose: () => void; onChanged: () => Promise<void> }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [unassigned, setUnassigned] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [leaderId, setLeaderId] = useState(team.leader?.id ?? null);

  const load = useCallback(async () => {
    try { const data = await api(`/admin/teams/${team.id}/members`); setMembers(data.members); setUnassigned(data.unassigned); } catch (error) { toast.error(errorMessage(error, 'Could not load members.')); }
  }, [team.id]);
  useEffect(() => { void load(); }, [load]);

  const matches = useMemo(() => { const needle = search.trim().toLowerCase(); return needle ? unassigned.filter((person) => `${person.name} ${person.email} ${person.ticket_code} ${person.church ?? ''}`.toLowerCase().includes(needle)).slice(0, 30) : unassigned.slice(0, 30); }, [search, unassigned]);

  const add = async () => {
    try { const data = await api(`/admin/teams/${team.id}/members`, { method: 'POST', body: JSON.stringify({ registration_ids: picked }) }); toast.success(data.message); setPicked([]); await load(); await onChanged(); } catch (error) { toast.error(errorMessage(error, 'Could not add members.')); }
  };
  const remove = async (member: Member) => {
    try { await api(`/admin/teams/${team.id}/members/${member.registration_id}`, { method: 'DELETE' }); toast.success(`${member.name} removed.`); await load(); await onChanged(); } catch (error) { toast.error(errorMessage(error, 'Could not remove member.')); }
  };
  const makeLeader = async (member: Member) => {
    try { await api(`/admin/teams/${team.id}`, { method: 'PATCH', body: JSON.stringify({ name: team.name, capacity: team.capacity, notes: team.notes, leader_id: member.user_id }) }); setLeaderId(member.user_id); toast.success(`${member.name} is now the team leader.`); await onChanged(); } catch (error) { toast.error(errorMessage(error, 'Could not set the leader.')); }
  };

  return (
    <Modal title={`${team.name} members`} subtitle={`${team.event.short_name}, code ${team.code}${team.capacity ? `, ${members.length}/${team.capacity}` : ''}`} onClose={onClose} size="xl">
      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <h3 className="text-base font-semibold">In this team ({members.length})</h3>
          <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
            {members.length === 0 && <li className="rounded-md border p-4 text-sm text-muted-foreground">No members yet. Add delegates from the right, or share the code <strong className="font-semibold">{team.code}</strong>; they can join from their dashboard.</li>}
            {members.map((member) => <li key={member.registration_id} className="flex items-center gap-3 rounded-md border p-3 text-sm"><span className="min-w-0 flex-1"><strong className="font-medium block truncate">{member.name}{leaderId === member.user_id && <span className="ml-2"><Badge tone="navy">Leader</Badge></span>}</strong><span className="block truncate text-[13px] text-muted-foreground">{member.church ?? member.email}</span></span>{leaderId !== member.user_id && <Button type="button" onClick={() => void makeLeader(member)} variant="ghost" size="sm">Make leader</Button>}<Button type="button" onClick={() => void remove(member)} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Remove</Button></li>)}
          </ul>
        </section>
        <section>
          <h3 className="text-base font-semibold">Add delegates without a team ({unassigned.length})</h3>
          <Input value={search} onChange={(event) => setSearch(event.target.value)} className="mt-2" placeholder="Search name, email, church or ticket" />
          <ul className="m-0 mt-2 grid max-h-[340px] list-none gap-1 overflow-y-auto p-0">
            {matches.length === 0 && <li className="p-3 text-sm text-muted-foreground">No one to add.</li>}
            {matches.map((person) => <li key={person.registration_id}><label className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"><Checkbox checked={picked.includes(person.registration_id)} onCheckedChange={() => setPicked((current) => current.includes(person.registration_id) ? current.filter((id) => id !== person.registration_id) : [...current, person.registration_id])} /><span className="min-w-0"><strong className="font-medium block truncate">{person.name}</strong><span className="block truncate text-[13px] text-muted-foreground">{person.church ?? person.email}, {person.ticket_code}</span></span></label></li>)}
          </ul>
          <Button type="button" disabled={picked.length === 0} onClick={() => void add()} className="mt-3 w-full">Add {picked.length || ''} to team</Button>
        </section>
      </div>
    </Modal>
  );
}

export function TeamsView() {
  const events = useEventOptions();
  const [eventSlug, setEventSlug] = useState('');
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  const [membersOf, setMembersOf] = useState<Team | null>(null);

  const load = useCallback(async () => {
    try { setTeams((await api(`/admin/teams${eventSlug ? `?event=${eventSlug}` : ''}`)).teams); } catch (error) { toast.error(errorMessage(error, 'Could not load teams.')); } finally { setLoading(false); }
  }, [eventSlug]);
  useEffect(() => { void load(); }, [load]);

  const table = useClientTable(teams, { search: (team) => `${team.name} ${team.code} ${team.leader?.name ?? ''}`, filters: { fill: (team, value) => value === 'empty' ? team.members_count === 0 : value === 'full' ? team.capacity !== null && team.members_count >= team.capacity : true }, date: (team) => team.created_at });

  const remove = async (team: Team) => {
    if (!(await confirmAction({ title: `Delete ${team.name}?`, description: `${team.members_count} member${team.members_count === 1 ? ' stays' : 's stay'} registered without a team.`, action: 'Delete team' }))) return;
    try { await api(`/admin/teams/${team.id}`, { method: 'DELETE' }); toast.success(`${team.name} deleted.`); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not delete the team.')); }
  };
  const copy = (code: string) => { void navigator.clipboard?.writeText(code).then(() => toast.success(`Copied ${code}.`)); };

  const columns: Column<Team>[] = [
    { key: 'name', header: 'Team', cell: (team) => <div className="min-w-0"><strong className="font-medium block truncate">{team.name}</strong>{!eventSlug && <span className="text-[13px] text-muted-foreground">{team.event.short_name}</span>}</div> },
    { key: 'code', header: 'Join code', cell: (team) => <Button type="button" onClick={(event) => { event.stopPropagation(); copy(team.code); }} variant="outline" size="sm" className="font-mono" title="Copy">{team.code}</Button> },
    { key: 'leader', header: 'Leader', cell: (team) => <span className="text-muted-foreground">{team.leader?.name ?? '—'}</span> },
    { key: 'members', header: 'Members', cell: (team) => <span className="font-semibold">{team.members_count}{team.capacity ? <span className="font-normal text-muted-foreground"> / {team.capacity}</span> : ''}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (team) => <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}><Button type="button" onClick={() => setMembersOf(team)} size="sm">Members</Button><Button type="button" onClick={() => setEditing(team)} variant="outline" size="sm">Edit</Button><Button type="button" onClick={() => void remove(team)} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Delete</Button></div> },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-prose text-[15px] leading-6 text-muted-foreground">Group delegates by church, ministry or committee. Delegates can join with a team’s code from their dashboard (My team).</p>
        <Combobox value={eventSlug} onValueChange={(slug) => { setEventSlug(slug); setLoading(true); }} options={[{ value: '', label: 'All events' }, ...events.map((item) => ({ value: item.slug, label: item.short_name }))]} searchPlaceholder="Search events" className={`${input} sm:w-60`} aria-label="Event" />
      </div>
      <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Team name, code or leader" filters={[{ key: 'fill', label: 'Members', options: [{ value: 'empty', label: 'No members yet' }, { value: 'full', label: 'Full' }] }]} values={table.values} onFilter={table.setFilter} dateRange={table.range} onDateRange={table.setRange} dateLabel="Created" onReset={table.reset} actions={<Button type="button" onClick={() => setEditing('new')}><Plus />New team</Button>} />
      <DataTable columns={columns} rows={table.shown} rowKey={(team) => team.id} loading={loading} onRowClick={setMembersOf} empty="No teams yet. Create one to start grouping delegates." />
      <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      {editing && <TeamForm team={editing === 'new' ? null : editing} events={events} eventSlug={eventSlug} onClose={() => setEditing(null)} onSaved={load} />}
      {membersOf && <TeamMembers team={membersOf} onClose={() => setMembersOf(null)} onChanged={load} />}
    </div>
  );
}

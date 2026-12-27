'use client';

import { variantLabel } from '../../lib/shop';
import { FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { AccountUser, fetchPhotoUrl, uploadPhoto } from '../../lib/events';
import { Empty, Field, api, comboInput } from './ui';
import { Icon } from './DashboardChrome';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import QRCode from '../shop/QRCode';
import { errorMessage, toast } from '../../lib/toast';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from '@/components/ui/dialog';

type ShopOrder = { id: number; reference: string; status: string; total: number; currency: string; pickup_code: string | null; paid_at: string | null; created_at: string | null; items: { name: string; color?: string | null; size?: string | null; quantity: number; line_total: number }[] };

const naira = (value: number) => `₦${value.toLocaleString('en-NG')}`;
const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive'> = { paid: 'success', pending: 'warning', failed: 'destructive' };
const STATUS_FILTERS = [{ value: 'all', label: 'All' }, { value: 'paid', label: 'Paid' }, { value: 'pending', label: 'Pending' }, { value: 'failed', label: 'Failed' }];
const PAGE_SIZE = 8;

const orderDate = (order: ShopOrder) => order.created_at ? new Date(order.created_at).toLocaleDateString('en-NG', { dateStyle: 'medium' }) : '—';
const itemLabel = (item: ShopOrder['items'][number]) => `${item.name}${variantLabel(item) ? ` (${variantLabel(item)})` : ''}`;

/** Full-screen pickup pass: big scannable QR code on white for the store scanner. */
function PickupQRCode({ order, onClose }: { order: ShopOrder; onClose: () => void }) {
  if (!order.pickup_code) return null;
  const copy = () => { void navigator.clipboard?.writeText(order.pickup_code ?? '').then(() => toast.success('Pickup code copied.')).catch(() => toast.error('Copy is blocked in this browser.')); };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="rounded-t-[1.75rem] p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:rounded-xl sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div><Badge variant="success">Ready for pickup</Badge><DialogTitle className="mt-2 text-xl font-semibold">Show this at the store</DialogTitle></div>
          <DialogCloseButton />
        </div>
        <div className="mt-5 rounded-2xl border border-ink/10 bg-white px-2 py-4 sm:px-4">
          <QRCode value={order.pickup_code} size={260} />
          <p className="mt-3 text-center font-mono text-xl font-bold  sm:text-2xl">{order.pickup_code}</p>
        </div>
        <p className="mt-3 text-center text-xs text-ink/65">Turn your screen brightness up and hold the phone flat for the scanner.</p>
        <div className="mt-5 grid gap-1.5 border-t border-ink/10 pt-4 text-sm">
          {order.items.map((item, index) => <div key={`${item.name}-${index}`} className="flex justify-between gap-3"><span className="min-w-0 text-ink/75">{itemLabel(item)} × {item.quantity}</span><span className="shrink-0 tabular-nums">{naira(item.line_total)}</span></div>)}
          <div className="mt-1 flex justify-between border-t border-ink/10 pt-2 font-bold"><span>{order.reference}</span><span className="tabular-nums">{naira(order.total)}</span></div>
        </div>
        <div className="mt-5 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={copy}>Copy code</Button>
          <Button className="flex-1" onClick={onClose}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function OrderHistory() {
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [scanning, setScanning] = useState<ShopOrder | null>(null);

  useEffect(() => { void api('/shop/orders').then((data) => setOrders(data.orders || [])).catch((requestError) => toast.error(errorMessage(requestError, 'Could not load your orders.'))).finally(() => setLoading(false)); }, []);

  const counts = useMemo(() => orders.reduce<Record<string, number>>((result, order) => ({ ...result, [order.status]: (result[order.status] ?? 0) + 1 }), { all: orders.length }), [orders]);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => (status === 'all' || order.status === status) && (!needle || [order.reference, order.pickup_code ?? '', orderDate(order), ...order.items.map(itemLabel)].join(' ').toLowerCase().includes(needle)));
  }, [orders, query, status]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  useEffect(() => { setPage(1); setExpanded(null); }, [query, status]);

  if (loading) return <Skeleton className="h-72" />;
  if (orders.length === 0) return <Empty title="No orders yet" text="Paid orders show here with a pickup QR code for the conference store."><Button asChild><a href="/dashboard/shop">Visit the shop</a></Button></Empty>;

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by product, reference or pickup code" aria-label="Search orders" className="lg:max-w-sm" />
        <Tabs value={status} onValueChange={setStatus}><TabsList className="h-11 max-w-full justify-start overflow-x-auto">{STATUS_FILTERS.map((filter) => <TabsTrigger key={filter.value} value={filter.value} className="h-9 gap-1.5">{filter.label}<span className="text-muted-foreground">{counts[filter.value] ?? 0}</span></TabsTrigger>)}</TabsList></Tabs>
      </div>
      {shown.length === 0 ? <Empty title="No orders match" text="Try another word or status."><Button variant="outline" onClick={() => { setQuery(''); setStatus('all'); }}>Clear filters</Button></Empty> : (
        <Card>
          <Table className="text-[15px]">
            <TableHeader className="hidden lg:table-header-group"><TableRow><TableHead className="px-5">Items</TableHead><TableHead>Reference</TableHead><TableHead>Date</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Pickup</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {shown.map((order) => {
                const isOpen = expanded === order.id;
                const canPickUp = order.status === 'paid' && Boolean(order.pickup_code);
                const badge = <Badge variant={STATUS_VARIANT[order.status] ?? 'secondary'} className="capitalize">{order.status}</Badge>;
                return (
                  <Fragment key={order.id}>
                    <TableRow className={isOpen ? 'border-0' : ''}>
                      <TableCell className="px-5 py-3.5">
                        <button type="button" onClick={() => setExpanded(isOpen ? null : order.id)} aria-expanded={isOpen} className="flex items-center gap-2 text-left font-medium"><Icon name="chevron" size={16} className={cn('shrink-0 text-muted-foreground transition-transform', !isOpen && '-rotate-90')} /><span>{order.items.map((item) => item.name).join(', ')}</span></button>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-6 text-sm text-muted-foreground lg:hidden">{orderDate(order)}, {naira(order.total)} {badge}</span>
                      </TableCell>
                      <TableCell className="hidden font-mono text-sm lg:table-cell">{order.reference}</TableCell>
                      <TableCell className="hidden whitespace-nowrap lg:table-cell">{orderDate(order)}</TableCell>
                      <TableCell className="hidden tabular-nums lg:table-cell">{naira(order.total)}</TableCell>
                      <TableCell className="hidden lg:table-cell">{badge}</TableCell>
                      <TableCell className="pr-5 text-right">{canPickUp && <Button size="sm" variant="outline" onClick={() => setScanning(order)}><Icon name="qr" />Pickup code</Button>}</TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={6} className="px-5 pb-5 pt-0 sm:pl-11">
                          <ul className="m-0 grid max-w-xl list-none gap-1.5 p-0">{order.items.map((item, index) => <li key={`${item.name}-${index}`} className="flex justify-between gap-3"><span className="text-muted-foreground">{itemLabel(item)} × {item.quantity}</span><span className="shrink-0 tabular-nums">{naira(item.line_total)}</span></li>)}</ul>
                          <p className="mt-2 font-mono text-sm text-muted-foreground lg:hidden">{order.reference}</p>
                          {order.status === 'pending' && <p className="mt-2 text-sm text-muted-foreground">Payment isn’t confirmed yet. If you paid, this will update shortly.</p>}
                          {order.status === 'failed' && <p className="mt-2 text-sm text-destructive">This payment didn’t go through, so there is no pickup code.</p>}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Order pages">
          <span className="text-sm text-muted-foreground">Page {current} of {pages}</span>
          <span className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setPage(current - 1)} disabled={current === 1}>Previous</Button><Button variant="outline" size="sm" onClick={() => setPage(current + 1)} disabled={current === pages}>Next</Button></span>
        </nav>
      )}
      {scanning && <PickupQRCode order={scanning} onClose={() => setScanning(null)} />}
    </div>
  );
}

const ROLES = ['Delegate', 'Minister', 'Leader', 'International delegate', 'MIV Member', 'Guest'];

/** Personal details and the photo reused on every attending card. */
export function Profile({ profile, onSaved, onLogout }: { profile: AccountUser; onSaved: (profile: AccountUser) => void; onLogout: () => void }) {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [role, setRole] = useState(profile.role ?? 'Delegate');
  const [church, setChurch] = useState(profile.church ?? '');
  const [stateCountry, setStateCountry] = useState(profile.state_country ?? '');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => { if (profile.has_photo) void fetchPhotoUrl().then(setPhotoUrl); }, [profile.has_photo]);

  const save = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setSaving(true);
    try {
      const data = await api('/auth/profile', { method: 'PUT', body: JSON.stringify({ name, phone, role, church, state_country: stateCountry }) });
      onSaved({ ...profile, ...data.user });
      toast.success('Your profile was saved.');
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      await uploadPhoto(file);
      setPhotoUrl(URL.createObjectURL(file));
      onSaved({ ...profile, has_photo: true });
      toast.success('Photo updated. It now appears on all your attending cards.');
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : 'Could not upload photo.');
    }
  };

  return (
    <form onSubmit={save} className="max-w-3xl">
      <Card>
        <CardContent className="flex items-center gap-5 border-b p-6">
          <Avatar className="size-20">{photoUrl && <AvatarImage src={photoUrl} alt="Your photo" className="object-cover" />}<AvatarFallback className="bg-primary text-2xl font-medium text-primary-foreground">{name.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
          <div>
            <p className="font-semibold">Your photo</p><p className="text-[15px] text-muted-foreground">Used on your attending cards.</p>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(changeEvent) => { void changePhoto(changeEvent.target.files?.[0]); changeEvent.target.value = ''; }} />
            <Button variant="outline" size="sm" className="mt-2" onClick={() => fileInput.current?.click()} type="button">{photoUrl ? 'Change photo' : 'Upload photo'}</Button>
          </div>
        </CardContent>
        <CardContent className="grid gap-5 p-6 sm:grid-cols-2">
          <Field id="p-name" label="Full name" className="sm:col-span-2"><Input id="p-name" required autoComplete="name" value={name} onChange={(changeEvent) => setName(changeEvent.target.value)} /></Field>
          <Field id="p-email" label="Email"><Input id="p-email" value={profile.email} disabled /></Field>
          <Field id="p-phone" label="Phone / WhatsApp"><Input id="p-phone" type="tel" autoComplete="tel" required value={phone} onChange={(changeEvent) => setPhone(changeEvent.target.value)} /></Field>
          <Field id="p-role" label="I attend as"><Combobox id="p-role" value={role} onValueChange={setRole} options={ROLES} className={comboInput} /></Field>
          <Field id="p-church" label="Church / ministry"><Input id="p-church" value={church} onChange={(changeEvent) => setChurch(changeEvent.target.value)} /></Field>
          <Field id="p-state" label="State / country" className="sm:col-span-2"><Input id="p-state" value={stateCountry} onChange={(changeEvent) => setStateCountry(changeEvent.target.value)} /></Field>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button><Button type="button" variant="ghost" onClick={onLogout} className="lg:hidden">Log out</Button></div>
        </CardContent>
      </Card>
    </form>
  );
}

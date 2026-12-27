'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { STANDARD_SIZES, variantLabel } from '../../lib/shop';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, ImageInput, Stats, SwitchRow, choice, input } from './adminUi';
import { useEventOptions } from './PeopleViews';
import { Badge, DataTable, Modal, Pagination, StatusTabs, TableToolbar, downloadCsv, formatDate, useClientTable, type Column } from './table';
import { Combobox } from '@/components/ui/combobox';
import { confirmAction } from '../../lib/confirm';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const naira = (value: number) => `₦${value.toLocaleString('en-NG')}`;

/* ------------------------------------------------------------ Products */

type Color = { name: string; hex: string; image?: string | null };
type ProductEvent = { slug: string; short_name: string } | null;
type Product = { id: number; event_id?: number | null; event?: ProductEvent; name: string; description: string | null; price: number; image: string | null; tag: string | null; colors: Color[] | null; sizes: string[] | null; stock: number | null; active: boolean; sort_order: number; created_at?: string | null };

function ProductForm({ product, events, onClose, onSaved }: { product: Product | null; events: ReturnType<typeof useEventOptions>; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ event_id: product?.event_id ? String(product.event_id) : '', name: product?.name ?? '', description: product?.description ?? '', price: product ? String(product.price) : '', image: product?.image ?? '', tag: product?.tag ?? '', stock: product?.stock == null ? '' : String(product.stock), active: product?.active ?? true, sort_order: String(product?.sort_order ?? 0) });
  const [colors, setColors] = useState<{ name: string; hex: string; image: string }[]>((product?.colors ?? []).map((color) => ({ name: color.name, hex: color.hex, image: color.image ?? '' })));
  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? []);
  const [customSize, setCustomSize] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (field: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));


  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const cleanColors = colors.filter((color) => color.name.trim()).map((color) => ({ name: color.name.trim(), hex: color.hex, image: color.image.trim() || null }));
      const payload = { ...form, event_id: form.event_id ? Number(form.event_id) : null, price: Number(form.price), stock: form.stock === '' ? null : Number(form.stock), sort_order: Number(form.sort_order), image: form.image || null, tag: form.tag || null, colors: cleanColors.length ? cleanColors : null, sizes: sizes.length ? sizes : null };
      await api(product ? `/admin/shop/products/${product.id}` : '/admin/shop/products', { method: product ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      toast.success(product ? `${form.name} saved.` : `${form.name} added to the shop.`);
      await onSaved();
      onClose();
    } catch (error) { toast.error(errorMessage(error, 'Could not save the product.')); } finally { setSaving(false); }
  };

  return (
    <Modal title={product ? `Edit ${product.name}` : 'New product'} onClose={onClose} size="xl" footer={<><Button type="button" onClick={onClose} variant="outline">Cancel</Button><Button type="submit" form="product-form" disabled={saving}>{saving ? 'Saving…' : product ? 'Save product' : 'Add product'}</Button></>}>
      <form id="product-form" onSubmit={submit} className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <Field title="Main photo"><ImageInput value={form.image} onChange={(url) => set('image', url)} showUrl={false} /></Field>
          <SwitchRow checked={form.active} onChange={(active) => set('active', active)} label="Visible in shop" />
        </div>
        <div className="grid content-start gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field title="Name" className="sm:col-span-2"><Input required value={form.name} onChange={(event) => set('name', event.target.value)} /></Field>
            <Field title="Description" className="sm:col-span-2"><Textarea value={form.description} onChange={(event) => set('description', event.target.value)} className="min-h-20" /></Field>
            <Field title="Price (₦)"><Input required type="number" min="0" value={form.price} onChange={(event) => set('price', event.target.value)} /></Field>
            <Field title="Stock (blank = unlimited)"><Input type="number" min="0" value={form.stock} onChange={(event) => set('stock', event.target.value)} /></Field>
            <Field title="Tag"><Input value={form.tag} onChange={(event) => set('tag', event.target.value)} placeholder="New, Limited set…" /></Field>
            <Field title="Event (optional)" className="sm:col-span-2"><Combobox value={form.event_id} onValueChange={(value) => set('event_id', value)} options={[{ value: '', label: 'General merch (all events)' }, ...events.filter((event) => event.id).map((event) => ({ value: String(event.id), label: event.short_name }))]} searchPlaceholder="Search events" className={input} /></Field>
            <Field title="Order"><Input type="number" min="0" value={form.sort_order} onChange={(event) => set('sort_order', event.target.value)} /></Field>
          </div>
          <div className="border-t pt-5">
            <div className="flex items-center justify-between"><strong className="font-medium text-sm">Colours</strong><Button type="button" onClick={() => setColors((current) => [...current, { name: '', hex: '#1b2a4e', image: '' }])} variant="ghost" size="sm"><Plus />Add colour</Button></div>
            <div className="mt-2 grid gap-2">
              {colors.length === 0 && <p className="text-sm text-muted-foreground">No colour options.</p>}
              {colors.map((color, index) => <div key={index} className="grid gap-2 sm:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.4fr)_40px]"><input type="color" value={color.hex} onChange={(event) => setColors((current) => current.map((item, position) => position === index ? { ...item, hex: event.target.value } : item))} className="h-10 w-12 cursor-pointer rounded-md border border-input bg-background p-1" aria-label="Colour" /><Input required value={color.name} onChange={(event) => setColors((current) => current.map((item, position) => position === index ? { ...item, name: event.target.value } : item))} placeholder="Navy" /><Input value={color.image} onChange={(event) => setColors((current) => current.map((item, position) => position === index ? { ...item, image: event.target.value } : item))} placeholder="Photo link for this colour" /><Button type="button" onClick={() => setColors((current) => current.filter((_, position) => position !== index))} variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label="Remove colour"><X /></Button></div>)}
            </div>
          </div>
          <div className="border-t pt-5">
            <strong className="font-medium text-sm">Sizes</strong>
            <ToggleGroup type="multiple" variant="outline" value={sizes} onValueChange={setSizes} aria-label="Sizes" className="mt-3 flex-wrap justify-start gap-2">{[...STANDARD_SIZES, ...sizes.filter((size) => !STANDARD_SIZES.includes(size))].map((size) => <ToggleGroupItem key={size} value={size} className={cn(choice, 'min-w-11 px-3')}>{size}</ToggleGroupItem>)}</ToggleGroup>
            <div className="mt-2 flex gap-2"><Input value={customSize} onChange={(event) => setCustomSize(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); const size = customSize.trim().toUpperCase(); if (size && !sizes.includes(size)) setSizes((current) => [...current, size]); setCustomSize(''); } }} className="max-w-[200px]" placeholder="Other size + Enter" /></div>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function ShopProductsView() {
  const events = useEventOptions();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);

  const load = useCallback(async () => {
    try { setProducts((await api('/admin/shop/products')).products); } catch (error) { toast.error(errorMessage(error, 'Could not load products.')); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const table = useClientTable(products, { search: (product) => `${product.name} ${product.tag ?? ''} ${product.description ?? ''}`, filters: { event: (product, value) => value === 'general' ? !product.event : product.event?.slug === value, visibility: (product, value) => (value === 'visible') === product.active, stock: (product, value) => value === 'out' ? product.stock === 0 : value === 'low' ? product.stock !== null && product.stock > 0 && product.stock <= 10 : true } });

  const toggle = async (product: Product) => {
    try { await api(`/admin/shop/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ ...product, active: !product.active }) }); toast.success(product.active ? `${product.name} hidden.` : `${product.name} is visible.`); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not update the product.')); }
  };
  const remove = async (product: Product) => {
    if (!(await confirmAction({ title: `Delete ${product.name}?`, action: 'Delete product' }))) return;
    try { await api(`/admin/shop/products/${product.id}`, { method: 'DELETE' }); toast.success(`${product.name} deleted.`); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not delete the product.')); }
  };

  const columns: Column<Product>[] = [
    { key: 'product', header: 'Product', cell: (product) => <div className="flex min-w-0 items-center gap-3"><img src={product.image || '/images/miv-logo.png'} alt="" className="h-11 w-11 shrink-0 rounded-lg bg-muted object-cover" /><span className="min-w-0"><strong className="font-medium block truncate">{product.name}</strong><span className="block truncate text-[13px] text-muted-foreground">{[product.event?.short_name, product.tag].filter(Boolean).join(', ')}</span></span></div> },
    { key: 'price', header: 'Price', cell: (product) => <strong className="font-semibold">{naira(product.price)}</strong> },
    { key: 'options', header: 'Options', cell: (product) => <div className="flex flex-wrap items-center justify-end gap-1 md:justify-start">{(product.colors ?? []).map((color) => <span key={color.name} title={color.name} className="h-4 w-4 rounded-full ring-1 ring-inset ring-black/10" style={{ background: color.hex }} />)}{(product.sizes?.length ?? 0) > 0 && <span className="text-[13px] text-muted-foreground">{product.sizes?.join(' ')}</span>}{!product.colors?.length && !product.sizes?.length && <span className="text-[13px] text-muted-foreground">—</span>}</div> },
    { key: 'stock', header: 'Stock', cell: (product) => product.stock === null ? <span className="text-muted-foreground">Unlimited</span> : product.stock === 0 ? <Badge tone="red">Sold out</Badge> : product.stock <= 10 ? <Badge tone="amber">{product.stock} left</Badge> : <span>{product.stock}</span> },
    { key: 'status', header: 'Visible', cell: (product) => <span className="flex justify-end md:justify-start" onClick={(event) => event.stopPropagation()}><Switch checked={product.active} onCheckedChange={() => void toggle(product)} aria-label={`Show ${product.name} in the shop`} /></span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (product) => <div className="flex justify-end gap-1.5" onClick={(event) => event.stopPropagation()}><Button type="button" onClick={() => setEditing(product)} variant="outline" size="sm">Edit</Button><Button type="button" onClick={() => void remove(product)} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Delete</Button></div> },
  ];

  return (
    <div className="grid gap-4">
      <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Search products" filters={[{ key: 'event', label: 'Event', options: [{ value: 'general', label: 'General merch' }, ...events.map((event) => ({ value: event.slug, label: event.short_name }))] }, { key: 'visibility', label: 'Visibility', options: [{ value: 'visible', label: 'Visible' }, { value: 'hidden', label: 'Hidden' }] }, { key: 'stock', label: 'Stock', options: [{ value: 'low', label: '10 or fewer left' }, { value: 'out', label: 'Sold out' }] }]} values={table.values} onFilter={table.setFilter} onReset={table.reset} actions={<Button type="button" onClick={() => setEditing('new')}><Plus />New product</Button>} />
      <DataTable columns={columns} rows={table.shown} rowKey={(product) => product.id} loading={loading} onRowClick={setEditing} empty="No products yet." />
      <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
      {editing && <ProductForm product={editing === 'new' ? null : editing} events={events} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

/* --------------------------------------------------------------- Orders */

type Order = {
  id: number; reference: string; status: string; total: number; pickup_code: string | null; paid_at: string | null; collected_at: string | null; created_at: string | null;
  items: { name: string; color?: string | null; size?: string | null; quantity: number; line_total: number }[];
  user: { name: string | null; email: string | null };
  events?: { slug: string; short_name: string }[];
};

const orderState = (order: Order) => order.collected_at ? 'collected' : order.status;
const itemText = (item: Order['items'][number]) => `${item.name}${variantLabel(item) ? ` (${variantLabel(item)})` : ''} × ${item.quantity}`;

export function AdminOrdersView() {
  const events = useEventOptions();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<Order | null>(null);
  const [pickup, setPickup] = useState('');
  const [collecting, setCollecting] = useState(false);
  const pickupInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try { setOrders((await api('/admin/shop/orders')).orders); } catch (error) { toast.error(errorMessage(error, 'Could not load orders.')); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const table = useClientTable(orders, { search: (order) => [order.reference, order.pickup_code, order.user.name, order.user.email, ...order.items.map((item) => item.name)].join(' '), filters: { state: (order, value) => orderState(order) === value, event: (order, value) => value === 'general' ? !(order.events?.length) : Boolean(order.events?.some((event) => event.slug === value)), product: (order, value) => order.items.some((item) => item.name === value) }, date: (order) => order.created_at, pageSize: 15 });
  const counts = orders.reduce<Record<string, number>>((result, order) => ({ ...result, [orderState(order)]: (result[orderState(order)] ?? 0) + 1 }), { '': orders.length });
  const paid = orders.filter((order) => order.status === 'paid');
  const products = [...new Set(orders.flatMap((order) => order.items.map((item) => item.name)))];

  // Units still to hand over (paid, not yet collected), by product, colour and size.
  const pickList = useMemo(() => {
    const totals = new Map<string, number>();
    paid.filter((order) => !order.collected_at).forEach((order) => order.items.forEach((item) => { const key = `${item.name}${variantLabel(item) ? `, ${variantLabel(item)}` : ''}`; totals.set(key, (totals.get(key) ?? 0) + item.quantity); }));
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [paid]);

  const collect = async (code: string) => {
    if (!code.trim()) return;
    setCollecting(true);
    try {
      const data = await api('/admin/shop/orders/collect', { method: 'POST', body: JSON.stringify({ pickup_code: code }) });
      toast.success(data.order.items.map(itemText).join(', '), { title: data.message, duration: 8000 });
      setPickup('');
      setViewing(null);
      await load();
    } catch (error) { toast.error(errorMessage(error, 'Could not collect this order.')); } finally { setCollecting(false); pickupInput.current?.focus(); }
  };

  const exportCsv = () => downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, ['Reference', 'Pickup code', 'Name', 'Email', 'Status', 'Items', 'Total', 'Ordered', 'Collected'], table.filtered.map((order) => [order.reference, order.pickup_code, order.user.name, order.user.email, orderState(order), order.items.map(itemText).join('; '), order.total, formatDate(order.created_at, true), order.collected_at ? formatDate(order.collected_at, true) : '']));

  const columns: Column<Order>[] = [
    { key: 'buyer', header: 'Buyer', cell: (order) => <div className="min-w-0"><strong className="font-medium block truncate">{order.user.name ?? 'Unknown'}</strong><span className="block truncate text-[13px] text-muted-foreground">{order.user.email}</span></div> },
    { key: 'items', header: 'Items', cell: (order) => <span className="line-clamp-2 max-w-[320px] text-muted-foreground">{order.items.map(itemText).join(', ')}</span> },
    { key: 'code', header: 'Pickup code', cell: (order) => <span className="font-mono text-[13px]">{order.pickup_code ?? '—'}</span> },
    { key: 'total', header: 'Total', cell: (order) => <strong className="font-semibold">{naira(order.total)}</strong> },
    { key: 'status', header: 'Status', cell: (order) => <Badge tone={orderState(order) === 'collected' ? 'navy' : orderState(order) === 'paid' ? 'green' : orderState(order) === 'pending' ? 'amber' : 'red'}>{orderState(order) === 'paid' ? 'To collect' : orderState(order).charAt(0).toUpperCase() + orderState(order).slice(1)}</Badge> },
    { key: 'date', header: 'Ordered', cell: (order) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(order.created_at)}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (order) => orderState(order) === 'paid' && order.pickup_code ? <Button type="button" onClick={(event) => { event.stopPropagation(); void collect(order.pickup_code ?? ''); }} size="sm">Hand over</Button> : null },
  ];

  return (
    <div className="grid gap-5">
      <Stats items={[
        { label: 'Revenue (paid)', value: naira(paid.reduce((sum, order) => sum + order.total, 0)) },
        { label: 'Paid orders', value: paid.length },
        { label: 'Waiting for pickup', value: counts.paid ?? 0 },
        { label: 'Collected', value: counts.collected ?? 0 },
      ]} />

      <form onSubmit={(event) => { event.preventDefault(); void collect(pickup); }} className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><strong className="font-medium block text-sm">Store collection</strong><span className="text-[13px] text-muted-foreground">Scan the buyer’s pickup QR code (or type the code) to hand over their order.</span></div>
        <Input ref={pickupInput} value={pickup} onChange={(event) => setPickup(event.target.value.toUpperCase())} className="font-mono sm:w-72" placeholder="JC27-ORD-…" aria-label="Pickup code" autoComplete="off" />
        <Button type="submit" disabled={collecting || !pickup.trim()}>{collecting ? 'Checking…' : 'Hand over'}</Button>
      </form>

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid content-start gap-4">
          <StatusTabs options={[{ value: '', label: 'All' }, { value: 'paid', label: 'To collect' }, { value: 'collected', label: 'Collected' }, { value: 'pending', label: 'Pending payment' }, { value: 'failed', label: 'Failed' }]} value={table.values.state ?? ''} onChange={(value) => table.setFilter('state', value)} counts={counts} />
          <TableToolbar query={table.query} onQuery={table.setQuery} placeholder="Pickup code, reference, name, email or product" filters={[{ key: 'event', label: 'Event', options: [{ value: 'general', label: 'General merch only' }, ...events.map((event) => ({ value: event.slug, label: event.short_name }))] }, { key: 'product', label: 'Product', options: products.map((name) => ({ value: name, label: name })) }]} values={table.values} onFilter={table.setFilter} dateRange={table.range} onDateRange={table.setRange} dateLabel="Ordered" onReset={table.reset} actions={<Button type="button" onClick={exportCsv} disabled={table.total === 0} variant="outline">Export CSV</Button>} />
          <DataTable columns={columns} rows={table.shown} rowKey={(order) => order.id} loading={loading} onRowClick={setViewing} empty="No orders match." />
          <Pagination page={table.page} pages={table.pages} total={table.total} pageSize={table.pageSize} onPage={table.setPage} onPageSize={table.setPageSize} />
        </div>
        <Card className="p-5 h-fit">
          <h3 className="text-base font-semibold">Still to hand over</h3>
          <p className="text-sm text-muted-foreground">Paid but not yet collected.</p>
          <ul className="m-0 mt-3 grid list-none gap-1.5 p-0 text-sm">
            {pickList.length === 0 && <li className="text-muted-foreground">Nothing waiting.</li>}
            {pickList.map(([name, quantity]) => <li key={name} className="flex justify-between gap-3"><span className="min-w-0 truncate">{name}</span><strong className="font-semibold">{quantity}</strong></li>)}
          </ul>
        </Card>
      </div>

      {viewing && (
        <Modal title={`Order ${viewing.reference}`} subtitle={`${viewing.user.name ?? ''}, ${viewing.user.email ?? ''}`} onClose={() => setViewing(null)} footer={orderState(viewing) === 'paid' && viewing.pickup_code ? <Button type="button" disabled={collecting} onClick={() => void collect(viewing.pickup_code ?? '')}>Hand over order</Button> : undefined}>
          <div className="grid gap-1.5 text-sm">{viewing.items.map((item, index) => <div key={index} className="flex justify-between gap-3"><span>{itemText(item)}</span><span>{naira(item.line_total)}</span></div>)}<div className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total</span><span>{naira(viewing.total)}</span></div></div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">{[['Status', orderState(viewing)], ['Pickup code', viewing.pickup_code ?? '—'], ['Ordered', formatDate(viewing.created_at, true)], ['Paid', formatDate(viewing.paid_at, true)], ['Collected', formatDate(viewing.collected_at, true)]].map(([label, value]) => <div key={label} className="rounded-md border p-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="m-0 mt-0.5 font-semibold capitalize">{value}</dd></div>)}</dl>
        </Modal>
      )}
    </div>
  );
}

'use client';

import { Fragment, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Field, input } from './adminUi';
import { cn } from '@/lib/utils';
import { Badge as UiBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogCloseButton, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

/* ------------------------------------------------------------------ Modal */

export function Modal({ title, subtitle, onClose, children, footer, size = 'md' }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const descriptionId = useId();
  const width = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }[size];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent {...(subtitle ? { 'aria-describedby': descriptionId } : {})} className={cn('flex max-h-[92dvh] max-w-none flex-col overflow-hidden rounded-t-xl sm:max-h-[calc(100dvh-3rem)] sm:rounded-xl', width)}>
        <header className="flex shrink-0 items-start justify-between gap-4 px-6 pb-4 pt-5">
          <div className="min-w-0">
            <DialogTitle className="m-0 text-lg font-semibold leading-snug">{title}</DialogTitle>
            {subtitle && <DialogDescription id={descriptionId} className="m-0 mt-1 text-sm leading-5 text-muted-foreground">{subtitle}</DialogDescription>}
          </div>
          <DialogCloseButton className="-mr-2 -mt-1 size-9 rounded-md bg-transparent hover:bg-accent hover:text-accent-foreground" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-1">{children}</div>
        {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-6 pb-[max(env(safe-area-inset-bottom),16px)] pt-4">{footer}</footer>}
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------------------------------------------- Badges */

const BADGE_TONES = { green: 'success', amber: 'warning', red: 'outline', blue: 'secondary', grey: 'outline', navy: 'default' } as const;
type Tone = keyof typeof BADGE_TONES;
const STATUS_TONE: Record<string, Tone> = {
  approved: 'green', published: 'green', paid: 'green', sent: 'green', collected: 'navy', closed: 'grey', contacted: 'blue', scheduled: 'blue', new: 'amber', pending: 'amber', draft: 'grey', rejected: 'red', failed: 'red', sending: 'blue',
};

export function Badge({ children, tone = 'grey' }: { children: ReactNode; tone?: Tone }) {
  return <UiBadge variant={BADGE_TONES[tone]} className={cn('whitespace-nowrap', tone === 'red' && 'border-transparent bg-destructive/10 text-destructive')}>{children}</UiBadge>;
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'grey'}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
}

export const formatDate = (iso?: string | null, withTime = false) => iso ? new Date(iso).toLocaleString('en-NG', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : '—';

/* -------------------------------------------------------- Filters & toolbar */

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[] };
export type FilterValues = Record<string, string>;

/** Search + Filters button (status selects and a date range) + optional actions. */
export function TableToolbar({ query, onQuery, placeholder, filters = [], values, onFilter, dateRange, onDateRange, dateLabel = 'Date', actions, onReset }: {
  query: string; onQuery: (value: string) => void; placeholder: string;
  filters?: FilterDef[]; values: FilterValues; onFilter: (key: string, value: string) => void;
  dateRange?: { from: string; to: string }; onDateRange?: (range: { from: string; to: string }) => void; dateLabel?: string;
  actions?: ReactNode; onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const active = filters.filter((filter) => values[filter.key]).length + (dateRange?.from ? 1 : 0) + (dateRange?.to ? 1 : 0);
  const hasPanel = filters.length > 0 || Boolean(onDateRange);

  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 gap-2">
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(event) => onQuery(event.target.value)} placeholder={placeholder} aria-label="Search" className="px-9" />
            {query && <Button type="button" variant="ghost" size="icon" onClick={() => onQuery('')} className="absolute right-1 top-1 size-8 text-muted-foreground" aria-label="Clear search"><X /></Button>}
          </div>
          {hasPanel && <Button type="button" variant="outline" onClick={() => setOpen((value) => !value)} aria-expanded={open} className={cn(open && 'bg-accent')}><SlidersHorizontal />Filters{active > 0 && <UiBadge className="px-1.5">{active}</UiBadge>}</Button>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {open && hasPanel && (
        <Card className="grid gap-4 bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {filters.map((filter) => <Field key={filter.key} title={filter.label}><Combobox value={values[filter.key] ?? ''} onValueChange={(value) => onFilter(filter.key, value)} options={[{ value: '', label: 'All' }, ...filter.options]} searchPlaceholder={`Search ${filter.label.toLowerCase()}`} className={input} /></Field>)}
          {onDateRange && dateRange && <>
            <Field title={`${dateLabel} from`}><Input type="date" value={dateRange.from} max={dateRange.to || undefined} onChange={(event) => onDateRange({ ...dateRange, from: event.target.value })} className="bg-background" /></Field>
            <Field title={`${dateLabel} to`}><Input type="date" value={dateRange.to} min={dateRange.from || undefined} onChange={(event) => onDateRange({ ...dateRange, to: event.target.value })} className="bg-background" /></Field>
          </>}
          <div className="sm:col-span-2 lg:col-span-4"><Button type="button" variant="outline" size="sm" onClick={onReset}>Clear all filters</Button></div>
        </Card>
      )}
    </div>
  );
}

/** Status tabs with counts, a quicker alternative to the filter panel. */
export function StatusTabs({ options, value, onChange, counts }: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void; counts?: Record<string, number> }) {
  return (
    <Tabs value={value || 'all'} onValueChange={(next) => onChange(next === 'all' ? '' : next)} className="min-w-0 max-w-full">
      <TabsList className="no-scrollbar h-11 max-w-full justify-start overflow-x-auto" aria-label="Status">
        {options.map((option) => <TabsTrigger key={option.value} value={option.value || 'all'} className="h-9 gap-1.5">{option.label}{counts && <span className="tabular-nums text-muted-foreground">{counts[option.value] ?? 0}</span>}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );
}

/* --------------------------------------------------------------- Pagination */

export function Pagination({ page, pages, total, pageSize, onPage, onPageSize }: { page: number; pages: number; total: number; pageSize: number; onPage: (page: number) => void; onPageSize?: (size: number) => void }) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  // Windowed page numbers: 1 … 4 5 6 … 20
  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter((number) => number === 1 || number === pages || Math.abs(number - page) <= 1);
  return (
    <div className="flex flex-col items-center justify-between gap-3 text-sm sm:flex-row">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="tabular-nums">{first}–{last} of {total}</span>
        {onPageSize && <Combobox value={String(pageSize)} onValueChange={(size) => onPageSize(Number(size))} options={[10, 15, 25, 50, 100].map((size) => ({ value: String(size), label: `${size} per page` }))} className={cn(input, 'h-9 w-36')} aria-label="Rows per page" />}
      </div>
      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <Button type="button" variant="ghost" size="sm" onClick={() => onPage(page - 1)} disabled={page === 1}>Previous</Button>
          {numbers.map((number, index) => (
            <Fragment key={number}>
              {index > 0 && number - numbers[index - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
              <Button type="button" variant={number === page ? 'outline' : 'ghost'} size="sm" onClick={() => onPage(number)} aria-current={number === page ? 'page' : undefined} className="min-w-9 tabular-nums">{number}</Button>
            </Fragment>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={() => onPage(page + 1)} disabled={page === pages}>Next</Button>
        </nav>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- Table */

export type Column<T> = { key: string; header: ReactNode; cell: (row: T) => ReactNode; className?: string };

/** Responsive table: a real table on desktop, stacked rows on phones. */
export function DataTable<T>({ columns, rows, rowKey, empty = 'Nothing to show.', loading = false, onRowClick }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string | number; empty?: ReactNode; loading?: boolean; onRowClick?: (row: T) => void }) {
  if (loading) return <Card className="grid gap-4 p-5">{[0, 1, 2, 3, 4].map((row) => <Skeleton key={row} className="h-9" />)}</Card>;
  const select = columns.find((column) => column.key === 'select');
  return (
    <Card className="overflow-hidden">
      <div className="hidden md:block">
        <Table>
          <TableHeader><TableRow className="hover:bg-transparent">{columns.map((column) => <TableHead key={column.key} scope="col" className={cn('h-11 whitespace-nowrap px-3 first:pl-5 last:pr-5', column.className)}>{column.header}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow className="hover:bg-transparent"><TableCell colSpan={columns.length} className="px-5 py-12 text-center text-muted-foreground">{empty}</TableCell></TableRow>}
            {rows.map((row) => (
              <TableRow key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn(onRowClick && 'cursor-pointer')}>
                {columns.map((column) => <TableCell key={column.key} className={cn('px-3 py-3 leading-5 first:pl-5 last:pr-5', column.className)}>{column.cell(row)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="m-0 list-none divide-y p-0 md:hidden">
        {rows.length === 0 && <li className="px-4 py-12 text-center text-sm text-muted-foreground">{empty}</li>}
        {select && rows.length > 0 && <li className="flex items-center gap-3 bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">{select.header}Select all on this page</li>}
        {rows.map((row) => (
          <li key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className="grid grid-cols-1 gap-2 px-4 py-4">
            {columns.map((column) => <div key={column.key} className="flex items-start justify-between gap-4 text-sm leading-5">{typeof column.header === 'string' && <span className="shrink-0 text-muted-foreground">{column.header}</span>}<div className="ml-auto min-w-0 text-right">{column.cell(row)}</div></div>)}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------ Client-side state */

type ClientTableOptions<T> = {
  search: (row: T) => string;
  filters?: Record<string, (row: T, value: string) => boolean>;
  date?: (row: T) => string | null | undefined;
  pageSize?: number;
};

/** Search, filters, date range and pagination over rows already loaded in the browser. */
export function useClientTable<T>(rows: T[], { search, filters = {}, date, pageSize: initialSize = 15 }: ClientTableOptions<T>) {
  const [query, setQuery] = useState('');
  const [values, setValues] = useState<FilterValues>({});
  const [range, setRange] = useState({ from: '', to: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (needle && !search(row).toLowerCase().includes(needle)) return false;
      for (const [key, value] of Object.entries(values)) if (value && filters[key] && !filters[key](row, value)) return false;
      if (date && (range.from || range.to)) {
        const iso = date(row);
        if (!iso) return false;
        const day = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
        if (range.from && day < range.from) return false;
        if (range.to && day > range.to) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, query, values, range]);

  useEffect(() => setPage(1), [query, values, range, pageSize]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);

  return {
    query, setQuery, values, setFilter: (key: string, value: string) => setValues((current) => ({ ...current, [key]: value })),
    range, setRange, page: current, setPage, pages, pageSize, setPageSize,
    filtered, shown: filtered.slice((current - 1) * pageSize, current * pageSize), total: filtered.length,
    reset: () => { setQuery(''); setValues({}); setRange({ from: '', to: '' }); },
  };
}

/** Downloads rows as a CSV file. */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (value: string | number | null | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

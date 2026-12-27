'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { API_URL } from '../../lib/api';
import { SESSION_KEY } from '../../lib/events';
import { photoSet } from '../../lib/photos';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

/** Authenticated JSON call used by the dashboard panels. */
export async function api(path: string, options: RequestInit = {}) {
  const token = window.localStorage.getItem(SESSION_KEY);
  const response = await fetch(API_URL + path, { ...options, headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: 'Bearer ' + token, ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const firstError = data.errors ? (Object.values(data.errors as Record<string, string[]>)[0]?.[0]) : undefined;
    throw new Error(firstError || data.message || 'Request failed.');
  }
  return data;
}

export function Countdown({ startsAt }: { startsAt: string }) {
  const target = new Date(startsAt).getTime();
  const [remaining, setRemaining] = useState(Math.max(target - Date.now(), 0));
  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(Math.max(target - Date.now(), 0)), 1000);
    return () => window.clearInterval(timer);
  }, [target]);
  const total = Math.floor(remaining / 1000);
  const values: [string, number][] = [['days', Math.floor(total / 86400)], ['hours', Math.floor((total % 86400) / 3600)], ['min', Math.floor((total % 3600) / 60)], ['sec', total % 60]];
  return <div className="flex gap-6">{values.map(([label, value]) => <div key={label}><strong className="block text-2xl font-semibold leading-tight tabular-nums">{value}</strong><span className="text-sm text-muted-foreground">{label}</span></div>)}</div>;
}

/** A labelled form control. Give the control the same `id`. */
export function Field({ id, label, className, children }: { id: string; label: string; className?: string; children: ReactNode }) {
  return <div className={cn('grid gap-2', className)}><Label htmlFor={id}>{label}</Label>{children}</div>;
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 rounded-xl border border-dashed p-6 sm:p-8">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-prose text-[15px] leading-6 text-muted-foreground">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Square event picture used in lists and headers. */
export function EventThumb({ image, className }: { image: string | null; className?: string }) {
  return <span className={cn('block size-12 shrink-0 overflow-hidden rounded-md bg-muted', className)}>{image && <img src={image} {...photoSet(image, '240px')} alt="" loading="lazy" className="size-full object-cover" />}</span>;
}

/** Look of a picked option in a ToggleGroup. */
export const choice = 'h-10 px-4 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground';
/** Makes a Combobox trigger match Input. */
export const comboInput = 'h-10 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

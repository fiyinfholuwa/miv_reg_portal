'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export type ComboboxOption = string | { value: string; label: string };

/** Matches on the visible label only, and keeps the options in their given order. */
export const matchLabel = (_value: string, search: string, keywords?: string[]) =>
  (keywords ?? []).join(' ').toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0;

/** On touch screens the search box waits for a tap, so the keyboard does not cover the list. */
export const openWithoutKeyboard = (event: Event) => {
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement | null)?.focus();
};

/** cmdk needs a non-empty value for every item; '' is a real choice here ("All events"). */
const itemKey = (value: string) => `option:${value}`;

/**
 * Searchable dropdown: shadcn's Popover + Command recipe with a <select>-like API.
 * Inside a <label>, the label text names it; elsewhere pass aria-label.
 * onValueChange only fires when the choice actually changes, as with <select>.
 */
export function Combobox({
  value, onValueChange, options, placeholder = 'Select…', searchPlaceholder = 'Search…', emptyText = 'No match found.',
  className, contentClassName, required, disabled, id, 'aria-label': ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  contentClassName?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  const items = options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option));
  const selected = items.find((item) => item.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          disabled={disabled}
          // Some of these sit in clickable table rows.
          onClick={(event) => event.stopPropagation()}
          className={cn('relative flex min-w-0 cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50', className)}
        >
          <span className={cn('min-w-0 truncate', !selected && 'text-muted-foreground')}>{selected?.label ?? placeholder}</span>
          <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 opacity-50 transition-transform duration-200', open && 'rotate-180')} />
        </button>
      </PopoverTrigger>
      {/* Keeps the browser's own "required" check when a form is submitted. */}
      {required && <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => undefined} className="sr-only" />}
      <PopoverContent align="start" onOpenAutoFocus={openWithoutKeyboard} className={cn('w-[--radix-popover-trigger-width] min-w-[200px] p-0', contentClassName)}>
        <Command filter={matchLabel} defaultValue={selected && itemKey(selected.value)}>
          <CommandInput placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
          <CommandList id={listId}>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.value}
                  value={itemKey(item.value)}
                  keywords={[item.label]}
                  onSelect={() => { setOpen(false); if (item.value !== value) onValueChange(item.value); }}
                >
                  <span className="min-w-0 flex-1">{item.label}</span>
                  <Check aria-hidden="true" className={cn(item.value === value ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

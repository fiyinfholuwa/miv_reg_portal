'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

const overlayClass = 'fixed inset-0 z-[120] bg-[#001428]/60 backdrop-blur-[2px] data-[state=open]:animate-[miv-overlay-in_.2s_ease-out]';

/** Outside presses that must not close the dialog and lose what was typed. */
export function keepOpenOutside(event: CustomEvent<{ originalEvent: Event }>) {
  const original = event.detail.originalEvent;
  const target = original.target as HTMLElement | null;
  // Dismissing a toast, or closing an open dropdown.
  if (target?.closest?.('[data-toaster]') || document.querySelector('[data-radix-popper-content-wrapper]')) event.preventDefault();
  // Dragging the overlay's own scrollbar.
  if (original instanceof PointerEvent && target && original.offsetX > target.clientWidth) event.preventDefault();
}

/** Start in the first field, not on the close button. On touch screens leave the keyboard down. */
export function focusFirstField(event: Event) {
  event.preventDefault();
  const content = event.currentTarget as HTMLElement;
  const field = window.matchMedia('(pointer: coarse)').matches ? null
    : content.querySelector<HTMLElement>('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([readonly]):not([tabindex="-1"]):not(:disabled), textarea:not(:disabled)');
  (field ?? content).focus();
}

/**
 * The content sits inside a scrolling overlay, so tall forms scroll as a page.
 * Phones get a sheet from the bottom edge, larger screens a centred dialog.
 */
const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { overlayClassName?: string }
>(({ className, overlayClassName, children, onOpenAutoFocus = focusFirstField, onInteractOutside = keepOpenOutside, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay data-lenis-prevent className={cn(overlayClass, 'flex overflow-y-auto overscroll-contain sm:p-6', overlayClassName)}>
      <DialogPrimitive.Content
        ref={ref}
        // Without a DialogDescription there is nothing to point at.
        aria-describedby={undefined}
        onOpenAutoFocus={onOpenAutoFocus}
        onInteractOutside={onInteractOutside}
        className={cn('miv-dialog relative mx-auto mt-auto w-full max-w-xl bg-white text-ink shadow-2xl outline-none sm:my-auto', className)}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Overlay>
  </DialogPrimitive.Portal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogTitle = DialogPrimitive.Title;
const DialogDescription = DialogPrimitive.Description;

/** The round × used by every dialog and sheet. */
const DialogCloseButton = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<typeof DialogPrimitive.Close> & { label?: string }>(
  ({ className, label = 'Close', ...props }, ref) => (
    <DialogPrimitive.Close ref={ref} aria-label={label} className={cn('grid size-10 shrink-0 place-items-center rounded-full bg-[#f1f4f7] text-ink transition-colors hover:bg-[#06142b] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1469a9]', className)} {...props}>
      <X aria-hidden="true" size={18} />
    </DialogPrimitive.Close>
  ),
);
DialogCloseButton.displayName = 'DialogCloseButton';

export { Dialog, DialogTrigger, DialogClose, DialogCloseButton, DialogContent, DialogTitle, DialogDescription, overlayClass };

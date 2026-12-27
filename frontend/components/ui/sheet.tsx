'use client';

import * as React from 'react';
import * as SheetPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { DialogCloseButton, keepOpenOutside, overlayClass } from '@/components/ui/dialog';

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetTitle = SheetPrimitive.Title;
const SheetDescription = SheetPrimitive.Description;

const sides = {
  bottom: 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[1.75rem] data-[state=open]:animate-[miv-sheet-in_.32s_cubic-bezier(.16,1,.3,1)]',
  left: 'inset-y-0 left-0 w-[min(86vw,320px)] data-[state=open]:animate-[miv-sheet-left_.32s_cubic-bezier(.16,1,.3,1)]',
  right: 'inset-y-0 right-0 w-[min(100%,340px)] data-[state=open]:animate-[miv-sheet-right_.32s_cubic-bezier(.16,1,.3,1)]',
};

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> & { side?: keyof typeof sides }
>(({ side = 'right', className, children, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <SheetPrimitive.Overlay data-lenis-prevent className={overlayClass} />
    <SheetPrimitive.Content
      ref={ref}
      data-lenis-prevent
      aria-describedby={undefined}
      onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
      onInteractOutside={keepOpenOutside}
      className={cn('fixed z-[120] flex flex-col overflow-y-auto overscroll-contain bg-white text-ink shadow-2xl outline-none', sides[side], className)}
      {...props}
    >
      {children}
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
));
SheetContent.displayName = SheetPrimitive.Content.displayName;

export { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription, DialogCloseButton as SheetCloseButton };

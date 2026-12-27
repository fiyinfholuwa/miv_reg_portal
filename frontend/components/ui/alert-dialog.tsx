'use client';

import * as React from 'react';
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import { cn } from '@/lib/utils';

const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogTitle = AlertDialogPrimitive.Title;
const AlertDialogDescription = AlertDialogPrimitive.Description;
const AlertDialogCancel = AlertDialogPrimitive.Cancel;
const AlertDialogAction = AlertDialogPrimitive.Action;

/** Sits above dialogs, because some questions are asked from inside one. */
const AlertDialogContent = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Portal>
    <AlertDialogPrimitive.Overlay data-lenis-prevent className="fixed inset-0 z-[160] flex overflow-y-auto bg-[#001428]/60 p-4 backdrop-blur-[2px] data-[state=open]:animate-[miv-overlay-in_.2s_ease-out]">
      <AlertDialogPrimitive.Content ref={ref} className={cn('m-auto w-full max-w-md rounded-[1.25rem] bg-white p-6 text-ink shadow-2xl outline-none data-[state=open]:animate-[miv-pop_.2s_ease-out]', className)} {...props} />
    </AlertDialogPrimitive.Overlay>
  </AlertDialogPrimitive.Portal>
));
AlertDialogContent.displayName = AlertDialogPrimitive.Content.displayName;

export { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction };

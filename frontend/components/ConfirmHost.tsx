'use client';

import { useEffect, useState } from 'react';
import { onConfirmRequest, type ConfirmRequest } from '../lib/confirm';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';

/** Shows the question asked by confirmAction(). Mounted once in the root layout. */
export default function ConfirmHost() {
  const [pending, setPending] = useState<(ConfirmRequest & { resolve: (confirmed: boolean) => void }) | null>(null);
  useEffect(() => onConfirmRequest((next) => setPending((current) => { current?.resolve(false); return next; })), []);
  if (!pending) return null;
  const answer = (confirmed: boolean) => { pending.resolve(confirmed); setPending(null); };
  const danger = pending.tone !== 'default';
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) answer(false); }}>
      <AlertDialogContent {...(pending.description ? {} : { 'aria-describedby': undefined })}>
        <AlertDialogTitle className="m-0 text-lg font-bold leading-snug text-[#03284a]">{pending.title}</AlertDialogTitle>
        {pending.description && <AlertDialogDescription className="m-0 mt-2 text-sm leading-6 text-ink/70">{pending.description}</AlertDialogDescription>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel className="rounded-full border border-ink/15 bg-white px-5 py-2.5 text-sm font-bold text-ink transition hover:border-ink/40">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => answer(true)} className={`rounded-full px-5 py-2.5 text-sm font-bold text-white transition ${danger ? 'bg-[#a82e26] hover:bg-[#8c1f1c]' : 'bg-[#03284a] hover:bg-[#0b4779]'}`}>{pending.action}</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

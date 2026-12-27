'use client';

import { useCallback, useEffect, useState } from 'react';
import { PushStatus, disablePush, enablePush, pushStatus, registerServiceWorker } from '../../lib/push';
import { toast } from '../../lib/toast';
import { Icon } from './DashboardChrome';
import { api } from './ui';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetCloseButton, SheetContent, SheetTitle } from '@/components/ui/sheet';

type Notice = { id: string; kind: string; title: string; body: string; link: string | null; read: boolean; created_at: string | null };
type Feed = { notifications: Notice[]; unread_count: number };

const KIND_ICON: Record<string, Parameters<typeof Icon>[0]['name']> = { announcement: 'megaphone', order: 'bag', testimony: 'heart', event: 'ticket', team: 'users' };
const POLL_MS = 60_000;

function timeAgo(value: string | null) {
  if (!value) return '';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}

const PUSH_HELP: Record<PushStatus, string> = {
  unsupported: 'This browser does not support push notifications.',
  'ios-needs-install': 'On iPhone and iPad, push only works after you add this site to your Home Screen (Share → Add to Home Screen), then open it from there.',
  'not-configured': 'Push notifications are not set up on the server yet.',
  denied: 'Notifications are blocked for this site. Allow them in your browser settings, then try again.',
  off: 'Get updates on this device even when the site is closed.',
  on: 'You’ll get updates on this device even when the site is closed.',
};

/**
 * Bell with unread badge. Opens a dropdown on desktop and a bottom sheet on
 * phones. Polls every minute while the tab is visible.
 */
export default function NotificationBell({ go }: { go: (href: string) => void }) {
  const [feed, setFeed] = useState<Feed>({ notifications: [], unread_count: 0 });
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const [push, setPush] = useState<PushStatus>('off');
  const [pushBusy, setPushBusy] = useState(false);

  const load = useCallback(() => api('/auth/notifications').then((data: Feed) => setFeed(data)).catch(() => undefined), []);

  useEffect(() => {
    void load();
    void registerServiceWorker().then(() => pushStatus()).then(setPush);
    // Keep in sync when the arrival prompt turns push on.
    const onPushChanged = (event: Event) => setPush((event as CustomEvent<PushStatus>).detail);
    window.addEventListener('miv-push-changed', onPushChanged);
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('miv-push-changed', onPushChanged); };
  }, [load]);

  const markRead = async (ids?: string[]) => {
    try {
      setFeed(await api('/auth/notifications/read', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) }));
    } catch {
      // Read state is a convenience; the next poll retries.
    }
  };

  const openNotice = (notice: Notice) => {
    if (!notice.read) void markRead([notice.id]);
    setOpen(false);
    if (notice.link) go(notice.link);
  };

  const togglePush = async () => {
    setPushBusy(true);
    try {
      const next = push === 'on' ? await disablePush() : await enablePush();
      setPush(next);
      if (next === 'on') toast.success('Push notifications are on for this device.');
      else if (push === 'on') toast.info('Push notifications are off for this device.');
      else toast.warning(PUSH_HELP[next]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change push notifications.');
    } finally {
      setPushBusy(false);
    }
  };

  const toggle = (next: boolean) => {
    setPhone(window.innerWidth < 640);
    setOpen(next);
  };

  const unread = feed.unread_count;
  const canToggle = push === 'on' || push === 'off' || push === 'denied';

  const panel = (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        {phone ? <SheetTitle className="text-base font-semibold">Notifications</SheetTitle> : <h2 className="text-base font-semibold">Notifications</h2>}
        <div className="flex items-center gap-1">
          {unread > 0 && <Button variant="ghost" size="sm" onClick={() => void markRead()}>Mark all as read</Button>}
          {phone && <SheetCloseButton />}
        </div>
      </div>
      <ul className="m-0 max-h-[min(60dvh,420px)] list-none overflow-y-auto p-1.5">
        {feed.notifications.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">You’re all caught up.</li>}
        {feed.notifications.map((notice) => (
          <li key={notice.id}>
            <button type="button" onClick={() => openNotice(notice)} className={`flex w-full gap-3 rounded-md p-3 text-left transition-colors hover:bg-accent`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted"><Icon name={KIND_ICON[notice.kind] ?? 'bell'} size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2"><strong className="text-sm leading-snug">{notice.title}</strong><span className="shrink-0 pt-0.5 text-[13px] text-muted-foreground">{timeAgo(notice.created_at)}</span></span>
                <span className="mt-0.5 line-clamp-2 block text-[13px] leading-5 text-muted-foreground">{notice.body}</span>
              </span>
              {!notice.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" role="img" aria-label="Unread" />}
            </button>
          </li>
        ))}
      </ul>
      <div className="border-t border-border p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0"><strong className="block text-sm">Push notifications</strong><span className="block text-xs leading-5 text-muted-foreground">{PUSH_HELP[push]}</span></span>
          {canToggle && (
            <Switch checked={push === 'on'} aria-label="Push notifications" disabled={pushBusy} onCheckedChange={() => void togglePush()} />
          )}
        </div>
      </div>
    </>
  );

  return (
    <Popover open={open && !phone} onOpenChange={toggle}>
      <PopoverTrigger asChild>
      <Button variant="ghost" size="icon" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className="relative">
        <Icon name="bell" />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[11px] font-semibold leading-none text-destructive-foreground">{unread > 9 ? '9+' : unread}</span>}
      </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Notifications" className="w-[380px] overflow-hidden rounded-lg p-0">{panel}</PopoverContent>
      {/* Phones get a sheet from the bottom edge instead. */}
      <Sheet open={open && phone} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">{panel}</SheetContent>
      </Sheet>
    </Popover>
  );
}

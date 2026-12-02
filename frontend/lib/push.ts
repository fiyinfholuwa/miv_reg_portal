import { apiUrl } from './api';
import { readSession } from './events';

/**
 * Browser Web Push (standard VAPID, no Firebase): register the service worker,
 * subscribe on a user click, and keep the backend's subscription list in sync.
 */
export type PushStatus = 'unsupported' | 'ios-needs-install' | 'not-configured' | 'denied' | 'off' | 'on';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('/sw.js').catch(() => null);
}

/** A failure we can explain to the person, with the stage it happened at. */
export class PushEnableError extends Error {
  constructor(message: string, public stage: string, public cause?: unknown) {
    super(message);
  }
}

const isBrave = () => Boolean((navigator as Navigator & { brave?: unknown }).brave);

function withTimeout<T>(promise: Promise<T>, ms: number, message: string, stage: string) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new PushEnableError(message, stage)), ms);
    promise.then((value) => { window.clearTimeout(timer); resolve(value); }, (error) => { window.clearTimeout(timer); reject(error); });
  });
}

/** Older Safari only supports the callback form of requestPermission. */
function requestPermission(): Promise<NotificationPermission> {
  return new Promise((resolve) => {
    const result = Notification.requestPermission((permission) => resolve(permission));
    if (result && typeof result.then === 'function') void result.then(resolve);
  });
}

/** Turn a browser error from subscribing into words a delegate can act on. */
function explain(error: unknown, stage: string): PushEnableError {
  if (error instanceof PushEnableError) return error;
  const name = error instanceof DOMException ? error.name : error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError') return new PushEnableError('Notifications are blocked for this site. Allow them in your browser settings, then try again.', stage, error);
  if (name === 'NotSupportedError') return new PushEnableError('This browser cannot receive push notifications. Try Chrome, Edge, Firefox or Safari.', stage, error);
  if (name === 'AbortError' || /push service/i.test(String((error as Error)?.message ?? ''))) {
    return new PushEnableError(isBrave()
      ? 'Brave blocks push notifications by default. Turn on “Use Google services for push messaging” in Brave settings (Privacy and security), then try again.'
      : 'Your browser could not reach its push service. Check your internet connection and try again, or use another browser.', stage, error);
  }
  return new PushEnableError('We could not turn on notifications on this device. Please try again.', stage, error);
}

/** Best effort: tell the server what went wrong so failures on real phones can be fixed. */
function report(error: PushEnableError) {
  const cause = error.cause instanceof Error ? error.cause : null;
  void fetch(apiUrl('/auth/push-subscriptions/errors'), {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${readSession()}` },
    body: JSON.stringify({ stage: error.stage, name: cause?.name ?? null, message: (cause?.message ?? error.message).slice(0, 500), permission: typeof Notification === 'undefined' ? null : Notification.permission }),
  }).catch(() => undefined);
}

/**
 * Built-in VAPID public key. Must match PushSettingsService::PUBLIC_KEY in the
 * backend. Kept in code so subscribing needs no network call before the
 * permission prompt (Safari only allows the prompt straight from a tap).
 */
export const VAPID_PUBLIC_KEY = 'BMBiwYmq1onmrpgjFt5_C1D3YQR_LO2dTEMBM_Ym7kmMUHt2wCU79w4L4MTpKJ8imugMWjQsQ01--DNP1hVZ0hU';

function keyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function sameKey(current: ArrayBuffer | null, expected: string) {
  if (!current) return false;
  const a = new Uint8Array(current);
  const b = keyBytes(expected);
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

async function send(method: 'POST' | 'DELETE', body: unknown) {
  const response = await fetch(apiUrl('/auth/push-subscriptions'), {
    method,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${readSession()}` },
    body: JSON.stringify(body),
  });
  if (response.status === 401) throw new PushEnableError('Your session has expired. Sign in again, then turn on notifications.', 'server');
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { message?: string } | null;
    throw new PushEnableError(data?.message ? `The server could not save notifications for this device: ${data.message}` : 'The server could not save notifications for this device. Please try again in a moment.', 'server');
  }
}

export async function pushStatus(): Promise<PushStatus> {
  if (typeof window === 'undefined') return 'unsupported';
  if (isIos() && !isStandalone()) return 'ios-needs-install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const subscription = await currentSubscription().catch(() => null);
  // A subscription made with an older key never receives pushes: treat it as off so the person re-enables.
  if (subscription && Notification.permission === 'granted' && sameKey(subscription.options.applicationServerKey, VAPID_PUBLIC_KEY)) {
    // Re-send so the server still has it (cheap, idempotent).
    void send('POST', { ...subscription.toJSON(), content_encoding: contentEncoding() }).catch(() => undefined);
    return 'on';
  }
  return 'off';
}

function contentEncoding() {
  const supported = (PushManager as unknown as { supportedContentEncodings?: string[] }).supportedContentEncodings;
  return supported?.includes('aes128gcm') || !supported ? 'aes128gcm' : 'aesgcm';
}

/** Must be called from a click handler: asks permission and subscribes. */
export async function enablePush(): Promise<PushStatus> {
  if (!pushSupported()) return isIos() && !isStandalone() ? 'ios-needs-install' : 'unsupported';
  let stage = 'permission';
  try {
    // Ask first, directly from the tap, before any other await.
    const permission = await requestPermission();
    if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';

    stage = 'service-worker';
    const registered = await registerServiceWorker();
    if (!registered && !(await navigator.serviceWorker.getRegistration())) {
      throw new PushEnableError('The notification service could not start in this browser. Reload the page and try again.', stage);
    }
    const registration = await withTimeout(navigator.serviceWorker.ready, 15_000, 'The notification service took too long to start. Reload the page and try again.', stage);

    stage = 'subscribe';
    const subscription = await subscribe(registration);

    stage = 'server';
    await send('POST', { ...subscription.toJSON(), content_encoding: contentEncoding() });
    return 'on';
  } catch (error) {
    const explained = explain(error, stage);
    report(explained);
    if (explained.cause instanceof DOMException && explained.cause.name === 'NotAllowedError') return 'denied';
    throw explained;
  }
}

/**
 * Subscribe with our key. A subscription made with an older key, or one the
 * browser holds in a bad state, is removed and the subscribe retried once.
 */
async function subscribe(registration: ServiceWorkerRegistration) {
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) };
  let existing = await registration.pushManager.getSubscription();
  if (existing && sameKey(existing.options.applicationServerKey, VAPID_PUBLIC_KEY)) return existing;
  if (existing) { await existing.unsubscribe().catch(() => undefined); existing = null; }

  try {
    return await registration.pushManager.subscribe(options);
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name !== 'InvalidStateError' && name !== 'AbortError') throw error;
    const stale = await registration.pushManager.getSubscription();
    await stale?.unsubscribe().catch(() => undefined);
    await new Promise((resolve) => window.setTimeout(resolve, 600));
    return registration.pushManager.subscribe(options);
  }
}

export async function disablePush(): Promise<PushStatus> {
  const subscription = await currentSubscription();
  if (subscription) {
    await send('DELETE', { endpoint: subscription.endpoint }).catch(() => undefined);
    await subscription.unsubscribe().catch(() => undefined);
  }
  return 'off';
}

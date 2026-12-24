import { apiUrl } from './api';

export const SESSION_KEY = 'jan-conf-session';
const ACCOUNT_CACHE_KEY = 'jan-conf-account';
export const PRIMARY_EVENT_SLUG = 'imlc';

/** `start`/`end` are 24h "HH:mm" in Lagos time; `time` is the legacy 12h label. */
export type ProgrammeSession = { start?: string | null; end?: string | null; time?: string; title: string; detail?: string | null };
export type ProgrammeDay = { day: string; date?: string | null; sessions: ProgrammeSession[] };
export type Hotel = { name: string; area: string | null; price: number | null; distance: string | null; conference_rate: boolean; phone: string | null; url: string | null; image: string | null; notes: string | null };

export type MivEvent = {
  id: number;
  slug: string;
  title: string;
  short_name: string;
  summary: string | null;
  description: string | null;
  date_label: string;
  starts_at: string | null;
  ends_at: string | null;
  location: string | null;
  image: string | null;
  attendance_options: string[];
  day_options: string[];
  offers_accommodation: boolean;
  programme: ProgrammeDay[];
  stream_url: string | null;
  stream_title: string | null;
  stream_live: boolean;
  publicity: { caption: string; assets: { title: string; image: string }[] };
  hotels: Hotel[];
  is_featured: boolean;
  registration_open: boolean;
  /** Only on the single-event endpoint. */
  partners?: EventPartner[];
};

export type EventPartner = { name: string; tier: string; logo: string | null; website: string | null; description: string | null };

export type EventRegistration = {
  id: number;
  ticket_code: string;
  attendance_mode: string | null;
  attendance_days: string[];
  needs_accommodation: boolean;
  accommodation_type?: 'free' | 'paid' | null;
  is_miv_member?: boolean | null;
  registered_at: string | null;
  checked_in_at?: string | null;
  team?: DelegateTeam | null;
  event: MivEvent;
};

export type DelegateTeam = { name: string; code: string; leader: string | null; leader_phone: string | null; members_count: number; notes: string | null };

export type AccountUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string | null;
  church: string | null;
  state_country: string | null;
  is_miv_member?: boolean | null;
  registration_completed: boolean;
  registered_events: string[];
  has_photo: boolean;
};

/** Thrown for API errors so callers can show the first field message. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public errors: Record<string, string[]> = {}) {
    super(message);
  }
}

export function readSession() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

/** The last account returned by the API, used only while a temporary profile read fails. */
export function readCachedAccount(): AccountUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(ACCOUNT_CACHE_KEY);
    if (!value) return null;
    const account = JSON.parse(value) as Partial<AccountUser>;
    return typeof account.id === 'number' && typeof account.email === 'string' ? account as AccountUser : null;
  } catch {
    return null;
  }
}

export function cacheAccount(account: AccountUser) {
  try {
    window.localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(account));
  } catch {
    // Storage can be unavailable in private browsing; the live session still works.
  }
}

/** Fired on window when someone signs in on the current page. */
export const SESSION_CHANGED_EVENT = 'miv-session-changed';

export function saveSession(token: string, account?: AccountUser) {
  window.localStorage.setItem(SESSION_KEY, token);
  if (account) cacheAccount(account);
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.localStorage.removeItem(ACCOUNT_CACHE_KEY);
}

export async function apiRequest<T = Record<string, unknown>>(path: string, options: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const token = options.auth ? readSession() : null;
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError('We could not reach the server. Check your connection and try again.', 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errors = (data.errors ?? {}) as Record<string, string[]>;
    const firstError = Object.values(errors)[0]?.[0];
    throw new ApiError(firstError ?? data.message ?? 'Something went wrong. Please try again.', response.status, errors);
  }

  return data as T;
}

const RETRY_DELAYS_MS = [600, 1500];
const ATTEMPT_TIMEOUT_MS = 12000;

/** True when the server could not be reached or failed, so trying again may work. */
const isTemporaryFailure = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500);

/** Run a read-only request, trying again after a dropped connection or server error. */
export async function withRetry<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new ApiError('The server took too long to respond. Please try again.', 0)), ATTEMPT_TIMEOUT_MS);
      });
      return await Promise.race([request(), timeout]);
    } catch (error) {
      if (attempt >= RETRY_DELAYS_MS.length || !isTemporaryFailure(error)) throw error;
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
  }
}

export const fetchEvent = (slug: string) => withRetry(async () => {
  const data = await apiRequest<{ event?: MivEvent }>(`/events/${encodeURIComponent(slug)}`);
  if (!data.event) throw new ApiError('We could not read the event details. Please try again.', 0);
  return data.event;
});
export const fetchEvents = () => withRetry(() => apiRequest<{ events: MivEvent[] }>('/events')).then((data) => data.events ?? []);
export const fetchMyRegistrations = () => apiRequest<{ registrations: EventRegistration[] }>('/auth/events', { auth: true }).then((data) => data.registrations);
export const fetchAccount = () => apiRequest<{ user: AccountUser }>('/auth/user', { auth: true }).then((data) => {
  cacheAccount(data.user);
  return data.user;
});

export function registerForEvent(slug: string, attendance: { attendance_mode?: string | null; attendance_days?: string[]; needs_accommodation?: boolean; accommodation_type?: 'free' | 'paid' | null; is_miv_member?: boolean | null }) {
  return apiRequest<{ status: 'registered' | 'updated'; registration: EventRegistration }>(`/auth/events/${encodeURIComponent(slug)}/register`, { body: attendance, auth: true });
}

/** An event needs the attendance step only when it offers a real choice. */
export function needsAttendanceStep(event: MivEvent) {
  return event.attendance_options.length > 1 || event.day_options.length > 0 || event.offers_accommodation;
}

/** Upload the photo used on "I will be attending" cards. */
export async function uploadPhoto(file: File) {
  const body = new FormData();
  body.append('photo', file);
  let response: Response;
  try {
    response = await fetch(apiUrl('/auth/photo'), { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${readSession()}` }, body });
  } catch {
    throw new ApiError('We could not reach the server to save your photo.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.errors?.photo?.[0] ?? data.message ?? 'We could not save your photo.', response.status);
}

/**
 * Publish a rendered card so links can show it. Returns a share link whose
 * preview (WhatsApp, Facebook, X, LinkedIn…) is the card image.
 */
export async function publishCard(slug: string, card: Blob): Promise<{ code: string; share_url: string; image_url: string }> {
  const body = new FormData();
  body.append('card', new File([card], 'card.png', { type: 'image/png' }));
  let response: Response;
  try {
    response = await fetch(apiUrl(`/auth/events/${encodeURIComponent(slug)}/card`), { method: 'POST', headers: { Accept: 'application/json', Authorization: `Bearer ${readSession()}` }, body });
  } catch {
    throw new ApiError('We could not reach the server to publish your card.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.errors?.card?.[0] ?? data.message ?? 'We could not publish your card.', response.status);
  return data;
}

/** The saved photo as a same-origin object URL (safe to draw on a canvas), or null. */
export async function fetchPhotoUrl(): Promise<string | null> {
  try {
    const response = await fetch(apiUrl('/auth/photo'), { headers: { Authorization: `Bearer ${readSession()}` } });
    if (!response.ok) return null;
    return URL.createObjectURL(await response.blob());
  } catch {
    return null;
  }
}

/** Public link for a published card, on this website's own domain. */
export function cardShareUrl(slug: string, code: string) {
  return `${window.location.origin}/events/${encodeURIComponent(slug)}/attending/${code}`;
}

export function eventPageUrl(slug: string) {
  return typeof window === 'undefined' ? `/events/${slug}` : `${window.location.origin}/events/${slug}`;
}

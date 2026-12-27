'use client';

import { toast } from '../../lib/toast';
import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AttendingCardStudio from '../attending/AttendingCardStudio';
import RegistrationMilestones from './RegistrationMilestones';
import { celebrate } from '../../lib/celebrate';
import {
  AccountUser,
  ApiError,
  EventRegistration,
  MivEvent,
  apiRequest,
  cacheAccount,
  fetchAccount,
  fetchEvent,
  fetchEvents,
  readCachedAccount,
  readSession,
  registerForEvent,
  saveSession,
  withRetry,
} from '../../lib/events';
import { Combobox } from '@/components/ui/combobox';
import { photoSet } from '../../lib/photos';
import { landingFonts } from '../landing/fonts';
import { openRegistration } from '../landing/hub-data';
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from '@/components/ui/dialog';

/**
 * One registration flow for every MIV event.
 *
 * Open it from anywhere with:
 *   window.dispatchEvent(new CustomEvent('open-registration-modal', { detail: { event: 'imlc' } }))
 *   detail.mode = 'login' opens the email-only sign-in instead of the new-account form;
 *   detail.registerEvent is then the event "Create account" registers for.
 * Links to "#register" and "/events/:slug#register" open it too.
 */
type Step = 'loading' | 'register' | 'login' | 'otp' | 'profile' | 'attendance' | 'already' | 'done' | 'unavailable' | 'missing';
type OpenDetail = { event?: string; mode?: 'login' | 'register'; returnTo?: string; closeTo?: string; registerEvent?: string; loginUrl?: string };
type AuthResponse = { status: 'authenticated' | 'otp_required'; token?: string; profile_required?: boolean; user?: AccountUser; email?: string };

const PENDING_EVENT_KEY = 'miv-pending-event';
const DEVICE = 'miv-hub-web';
const registerPhoto = '/images/photos/hd/preach-conference-1600.webp';
const loginPhoto = '/images/photos/hd/crowd-point-1600.webp';
const ROLES = ['Delegate', 'Minister', 'Leader', 'International delegate', 'MIV Member', 'Guest'];

export default function RegistrationModal({ defaultEvent }: { defaultEvent?: string } = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('loading');
  const [flow, setFlow] = useState<'register' | 'login'>('register');
  const [event, setEvent] = useState<MivEvent | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [registration, setRegistration] = useState<EventRegistration | null>(null);
  const [returnTo, setReturnTo] = useState('/dashboard');
  const [closeTo, setCloseTo] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState('Delegate');
  const [church, setChurch] = useState('');
  const [stateCountry, setStateCountry] = useState('');
  const [mode, setMode] = useState('');
  const [days, setDays] = useState<string[]>([]);
  const [accommodation, setAccommodation] = useState(false);
  const [accommodationType, setAccommodationType] = useState<'free' | 'paid' | null>(null);
  const [isMember, setIsMember] = useState<boolean | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const returnToRef = useRef('/dashboard');
  const lastDetailRef = useRef<OpenDetail>({});
  // Each start (or close) gets a new number, so a slower, older load cannot take over.
  const runRef = useRef(0);
  const [otherEvents, setOtherEvents] = useState<MivEvent[] | null>(null);

  const resetAttendance = (nextEvent: MivEvent | null) => {
    setMode(nextEvent?.attendance_options[0] ?? '');
    setDays(nextEvent?.day_options ?? []);
    setAccommodation(false);
    setAccommodationType(null);
  };

  /** Decide what an authenticated person sees next for the selected event. */
  const continueWithEvent = useCallback(async (account: AccountUser, selected: MivEvent | null) => {
    if (!account.registration_completed) {
      setName((current) => current || (account.name === 'Pending delegate' ? '' : account.name));
      setPhone((current) => current || account.phone || '');
      setRole(account.role || 'Delegate');
      setChurch(account.church || '');
      setStateCountry(account.state_country || '');
      setStep('profile');
      return;
    }
    if (!selected) {
      finish(returnToRef.current);
      return;
    }
    if (account.registered_events.includes(selected.slug)) {
      setStep('already');
      return;
    }
    // Every event asks the membership question, so the attendance step always shows.
    setIsMember(account.is_miv_member ?? null);
    setStep('attendance');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useCallback(async (detail: OpenDetail) => {
    const run = ++runRef.current;
    const isStale = () => run !== runRef.current;
    lastDetailRef.current = detail;
    setOpen(true);
    setStep('loading');
    setOtp('');
    setRegistration(null);
    setReturnTo(detail.returnTo || '/dashboard');
    returnToRef.current = detail.returnTo || '/dashboard';
    setCloseTo(detail.closeTo ?? null);
    setFlow(detail.mode === 'login' ? 'login' : 'register');

    let selected: MivEvent | null = null;
    try {
      if (detail.event) selected = await fetchEvent(detail.event);
    } catch (eventError) {
      if (isStale()) return;
      // Stop here: carrying on without the event would look like a completed registration.
      setEvent(null);
      if (!(eventError instanceof ApiError && eventError.status === 404)) {
        setStep('unavailable');
        return;
      }
      setOtherEvents(null);
      setStep('missing');
      const events = await fetchEvents().catch(() => []);
      if (!isStale()) setOtherEvents(events.filter((item) => item.registration_open));
      return;
    }
    if (isStale()) return;
    setEvent(selected);
    resetAttendance(selected);

    if (readSession()) {
      try {
        const account = await withRetry(fetchAccount);
        if (isStale()) return;
        setUser(account);
        await continueWithEvent(account, selected);
        return;
      } catch (sessionError) {
        if (isStale()) return;
        const cachedAccount = readCachedAccount();
        if (!(sessionError instanceof ApiError && sessionError.status === 401) && cachedAccount) {
          // Keep the token and continue with the last known profile during a temporary
          // profile-read failure. The registration endpoint remains authoritative.
          setUser(cachedAccount);
          await continueWithEvent(cachedAccount, selected);
          return;
        }
        if (sessionError instanceof ApiError && sessionError.status === 401) {
          // Do not silently log the person out. Let them retry the existing token or
          // explicitly sign in again if the server has genuinely revoked it.
          setStep('login');
          return;
        }
        // No cached profile is available, so retain the token and offer a retry.
        setStep('unavailable');
        return;
      }
    }
    setStep(detail.mode === 'login' ? 'login' : 'register');
  }, [continueWithEvent]);

  useEffect(() => {
    const eventSlugFromPath = (pathname: string) => {
      const match = pathname.match(/^\/events\/([^/]+)\/?$/);
      return match ? decodeURIComponent(match[1]) : undefined;
    };

    const openFromUrl = (url: URL) => {
      if (url.origin !== window.location.origin || url.hash !== '#register') return;
      window.history.pushState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
      void start({ event: eventSlugFromPath(url.pathname) || defaultEvent });
    };

    const openFromLink = (clickEvent: MouseEvent) => {
      const target = clickEvent.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>('a[href]');
      if (!link) return;
      const url = new URL(link.href, window.location.href);
      if (url.hash !== '#register' || url.origin !== window.location.origin) return;
      clickEvent.preventDefault();
      openFromUrl(url);
    };
    const openFromEvent = (customEvent: Event) => {
      const detail = customEvent instanceof CustomEvent && customEvent.detail && typeof customEvent.detail === 'object' ? customEvent.detail as OpenDetail : {};
      void start(detail);
    };
    const closeOnBack = () => {
      if (window.location.hash === '#register') return;
      runRef.current += 1;
      setOpen(false);
    };
    document.addEventListener('click', openFromLink);
    window.addEventListener('open-registration-modal', openFromEvent);
    window.addEventListener('popstate', closeOnBack);
    if (window.location.hash === '#register') void start({ event: eventSlugFromPath(window.location.pathname) || defaultEvent });
    return () => {
      document.removeEventListener('click', openFromLink);
      window.removeEventListener('open-registration-modal', openFromEvent);
      window.removeEventListener('popstate', closeOnBack);
    };
  }, [start, defaultEvent]);

  function close() {
    runRef.current += 1;
    setOpen(false);
    if (closeTo) {
      router.push(closeTo);
    } else if (window.location.hash === '#register') {
      // Event pages hide their content while "#register" is in the address, so clear it.
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
      window.dispatchEvent(new Event('hashchange'));
    }
  }

  function finish(path: string) {
    try { window.localStorage.removeItem(PENDING_EVENT_KEY); } catch { /* storage unavailable */ }
    setOpen(false);
    router.push(path);
  }

  const rememberPendingEvent = () => {
    try {
      if (event) window.localStorage.setItem(PENDING_EVENT_KEY, event.slug);
      else window.localStorage.removeItem(PENDING_EVENT_KEY);
    } catch { /* storage unavailable */ }
  };

  const handleAuthResponse = async (data: AuthResponse) => {
    if (data.status === 'otp_required') {
      rememberPendingEvent();
      setOtp('');
      setStep('otp');
      return;
    }
    if (!data.token || !data.user) throw new ApiError('Sign-in did not complete. Please try again.', 500);
    saveSession(data.token, data.user);
    setUser(data.user);
    if (step === 'otp') celebrate('small');
    await continueWithEvent(data.user, event);
  };

  const sendRegister = () => apiRequest<AuthResponse>('/auth/register', { body: { name, email, phone, device_name: DEVICE } });
  const sendLogin = () => apiRequest<AuthResponse>('/auth/login', { body: { email, device_name: DEVICE } });

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (step === 'missing') return;
    if (step === 'unavailable') {
      void start(lastDetailRef.current);
      return;
    }
    setSubmitting(true);
    try {
      if (step === 'register') {
        await handleAuthResponse(await sendRegister());
      } else if (step === 'login') {
        await handleAuthResponse(await sendLogin());
      } else if (step === 'otp') {
        if (!/^\d{6}$/.test(otp)) throw new ApiError('Enter the 6-digit code sent to your email.', 422);
        await handleAuthResponse(await apiRequest<AuthResponse>('/auth/verify-otp', { body: { email, otp, device_name: DEVICE } }));
      } else if (step === 'profile') {
        const data = await apiRequest<{ user: AccountUser }>('/auth/profile', { method: 'PUT', auth: true, body: { name, phone, role, church, state_country: stateCountry } });
        cacheAccount(data.user);
        setUser(data.user);
        celebrate('small');
        await continueWithEvent(data.user, event);
      } else if (step === 'attendance' && event) {
        if (event.day_options.length > 0 && days.length === 0) throw new ApiError('Choose at least one day you can attend.', 422);
        if (isMember === null) throw new ApiError('Let us know whether you are an MIV member.', 422);
        const wantsRoom = accommodation && event.offers_accommodation && !/online/i.test(mode);
        if (wantsRoom && !accommodationType) throw new ApiError('Choose free or paid accommodation.', 422);
        const result = await registerForEvent(event.slug, { attendance_mode: mode || null, attendance_days: event.day_options.length ? days : undefined, needs_accommodation: wantsRoom, accommodation_type: wantsRoom ? accommodationType : null, is_miv_member: isMember });
        setRegistration(result.registration);
        setUser((current) => current ? { ...current, is_miv_member: isMember, registered_events: [...current.registered_events, event.slug] } : current);
        setStep('done');
        celebrate('big');
      } else if (step === 'done' || step === 'already') {
        finish(event ? `/dashboard/events/${event.slug}${step === 'done' ? '?welcome=1' : ''}` : returnTo);
      }
    } catch (submitError) {
      toast.error(submitError instanceof Error ? submitError.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resendCode = async () => {
    setSubmitting(true);
    try {
      await (flow === 'login' ? sendLogin() : sendRegister());
      setOtp('');
      toast.success('A new code is on its way to your email.');
    } catch (resendError) {
      toast.error(resendError instanceof Error ? resendError.message : 'We could not resend the code.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchTo = (next: 'register' | 'login') => {
    if (next === step) return;
    const { registerEvent, loginUrl } = lastDetailRef.current;
    if (next === 'register' && !event && registerEvent) {
      // Same as pressing "Register Now" on the page.
      openRegistration({ event: registerEvent, loginUrl: window.location.href });
      return;
    }
    if (next === 'login' && event && loginUrl) {
      // They first opened a plain log in, so go back to that without the event.
      window.history.replaceState(window.history.state, '', loginUrl);
      void start({ mode: 'login', registerEvent: event.slug });
      return;
    }
    setFlow(next);
    setStep(next);
  };

  const goBack = () => {
    if (step === 'otp') setStep(flow);
    else close();
  };

  if (!open) return null;

  const steps = stepList(flow, event);
  const stepIndex = Math.max(0, steps.findIndex((item) => item.keys.includes(step)));
  const showTabs = step === 'register' || step === 'login';
  // The first screens are short, so the photo gets more room. Later steps need it for their forms.
  const signingIn = showTabs || step === 'otp' || step === 'loading';
  // Uploaded event images are often flyers with text, which a tall panel would crop.
  const photo = flow === 'login' ? loginPhoto : event?.image?.startsWith('/images/photos/hd/') && !event.image.includes('collage-') ? event.image : registerPhoto;
  const titles: Record<Step, string> = {
    loading: 'One moment…',
    register: 'Create your account',
    login: 'Welcome back',
    otp: 'Check your email',
    profile: 'A little about you',
    attendance: 'Your details for this event',
    already: "You're already registered",
    done: "You're in! Share the news",
    unavailable: "We couldn't connect",
    missing: "We couldn't find that event",
  };
  const submitLabel: Record<Step, string> = {
    loading: 'Please wait…',
    register: 'Send my code',
    login: 'Log in',
    otp: 'Verify code',
    profile: event ? 'Continue' : 'Save and go to dashboard',
    attendance: 'Complete registration',
    already: 'Open my event',
    done: 'Go to my event',
    unavailable: 'Try again',
    missing: '',
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent overlayClassName="bg-[#000a16]/85 backdrop-blur-md" className={`${landingFonts} flex flex-col overflow-hidden rounded-t-[1.5rem] bg-white text-[#0c0d10] shadow-[0_40px_120px_rgba(0,0,0,.6)] sm:max-w-5xl sm:rounded-none md:min-h-[600px] md:flex-row`} style={{ fontFamily: "'Barlow', var(--font-inter), system-ui, sans-serif" }}>
        <aside className={`relative flex shrink-0 items-center gap-3.5 overflow-hidden py-4 pl-6 pr-16 text-white md:w-[260px] md:flex-col md:items-stretch md:justify-between md:p-7 ${flow === 'login' ? 'bg-[#a82e26]' : 'bg-[#03284a]'} ${signingIn ? 'lg:w-[420px]' : ''}`}>
          <img key={photo} src={photo} {...photoSet(photo, '(min-width: 768px) 900px, 1px')} {...(photo === loginPhoto ? { style: { objectPosition: '10% 10%' } } : {})} alt="" className="miv-fade absolute inset-0 hidden h-full w-full object-cover md:block" />
          <div aria-hidden="true" className={`absolute inset-0 hidden md:block ${flow === 'login' ? 'bg-[linear-gradient(0deg,rgba(130,24,19,.97)_12%,rgba(130,24,19,.65)_42%,rgba(130,24,19,0)_68%)]' : 'bg-[linear-gradient(0deg,rgba(3,40,74,.97)_12%,rgba(3,40,74,.7)_50%,rgba(3,40,74,.1)_80%)]'}`} />
          <img src="/images/miv-logo.png" alt="The Men of Issachar Vision" className="relative h-12 w-12 shrink-0 object-contain md:h-14 md:w-14" />
          <div className="relative min-w-0">
            {event && <p className="m-0 mb-1 hidden text-base font-semibold text-white/85 md:block">{event.date_label}</p>}
            <p className={`m-0 font-[family-name:var(--font-quote)] text-[22px] italic leading-[1.15] [text-wrap:balance] ${signingIn ? 'md:text-[32px]' : 'md:text-[26px]'}`}>{event ? event.title : 'One account for every MIV event.'}</p>
            {steps.length > 1 && (
              <ol className="m-0 mt-6 hidden list-none gap-3.5 border-t border-white/25 p-0 pt-6 md:grid">
                {steps.map((item, index) => {
                  const finished = index < stepIndex || step === 'done';
                  const current = index === stepIndex && !finished;
                  return (
                    <li key={item.label} aria-current={current ? 'step' : undefined} className="flex items-center gap-3">
                      <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${finished ? 'bg-[#2f7d4f] text-white' : current ? 'bg-white text-[#00203f]' : 'border border-white/50 text-white/85'}`}>{finished ? '✓' : index + 1}</span>
                      <span className={`text-base ${current ? 'font-bold text-white' : 'font-medium text-white/80'}`}>{item.label}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </aside>

        <section className={`flex min-w-0 flex-1 flex-col ${signingIn ? 'justify-center' : ''}`}>
          <DialogCloseButton label={flow === 'login' ? 'Close log in' : 'Close registration'} className="absolute right-4 top-4 z-10 bg-white md:bg-[#e9edf2]" />
          <div className="px-6 pt-6 sm:px-10 sm:pt-10">
            {showTabs && (
              <div className="mb-7 grid grid-cols-2 bg-[#e9edf2] p-1 md:mr-14" role="group" aria-label="New or returning">
                {([['register', 'Create account'], ['login', 'Log in']] as const).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={step === value} onClick={() => switchTo(value)} className={`px-3 py-3 text-base font-bold transition-colors duration-200 ${step !== value ? 'text-[#4d5460] hover:text-[#00203f]' : value === 'login' ? 'bg-[#a82e26] text-white' : 'bg-[#03284a] text-white'}`}>{label}</button>
                ))}
              </div>
            )}
            {!showTabs && steps.length > 1 && !['loading', 'done', 'already', 'unavailable', 'missing'].includes(step) && <p className="m-0 mb-1.5 text-base font-semibold text-[#a82e26]">Step {stepIndex + 1} of {steps.length}</p>}
            <DialogTitle className={`m-0 !font-display text-[38px] font-normal uppercase leading-[1.05] text-[#00203f] [text-wrap:balance] ${showTabs ? 'sm:text-[56px]' : 'md:pr-14 sm:text-[44px]'}`}>{titles[step]}</DialogTitle>
          </div>

          <form onSubmit={submit} className={`flex flex-col ${signingIn ? '' : 'flex-1'} px-6 pb-[max(env(safe-area-inset-bottom),24px)] pt-3 sm:px-10 sm:pb-10`} noValidate={step === 'loading'}>
            <div className="flex-1">
              {step === 'loading' && <p className="text-[#4d5460]">Getting things ready…</p>}

              {step === 'unavailable' && (
                <p role="alert" className="max-w-xl text-[#4d5460]">This is usually a weak connection. You haven’t lost your place: check your internet, then tap <strong className="text-[#0c0d10]">Try again</strong> to continue.</p>
              )}

              {step === 'missing' && (
                <div className="max-w-xl">
                  <p role="alert" className="text-[#4d5460]">The link may be mistyped or out of date.{otherEvents?.length ? ' Choose the event you want to register for:' : ''}</p>
                  {otherEvents === null && <p className="mt-5 text-sm text-[#4d5460]">Loading events…</p>}
                  {otherEvents?.length === 0 && <a href="/events" className="mt-5 inline-block py-2 font-bold text-[#a82e26] hover:underline">See all events →</a>}
                  {otherEvents && otherEvents.length > 0 && (
                    <div className="mt-5 grid gap-3">
                      {otherEvents.map((item) => (
                        <button key={item.slug} type="button" onClick={() => void start({ ...lastDetailRef.current, event: item.slug })} className="border-2 border-[#e4e7ec] bg-white p-4 text-left transition hover:border-[#1460a1]">
                          <span className="block text-sm text-[#4d5460]">{item.date_label}</span>
                          <strong className="mt-1 block">{item.title}</strong>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === 'register' && (
                <div className="grid max-w-xl gap-5">
                  <p className="text-[#4d5460]">{event ? <>Register for <strong className="text-[#0c0d10]">{event.title}</strong>. </> : null}We’ll email you a 6-digit code to confirm it’s you.</p>
                  <Field label="Full name"><input autoFocus required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Adebayo Ogunleye" /></Field>
                  <Field label="Email address"><input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" /></Field>
                  <Field label="Phone / WhatsApp"><input required type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="+234 803 456 7821" /></Field>
                </div>
              )}

              {step === 'login' && (
                <div className="grid max-w-xl gap-5">
                  <p className="text-[#4d5460]">Enter the email you registered with{event ? <> and we’ll add <strong className="text-[#0c0d10]">{event.short_name}</strong> to your events</> : null}. No password needed.</p>
                  <Field label="Email address"><input autoFocus required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" /></Field>
                </div>
              )}

              {step === 'otp' && (
                <div className="max-w-xl">
                  <p className="text-[#4d5460]">Enter the 6-digit code we sent to <strong className="text-[#0c0d10]">{email}</strong>. You can also tap the link in the email.</p>
                  <Field label="Verification code" className="mt-6"><input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className={`${inputClass} text-2xl tracking-[0.45em]`} placeholder="000000" /></Field>
                  <button type="button" onClick={() => void resendCode()} disabled={submitting} className="mt-4 text-sm font-bold text-[#1460a1] disabled:opacity-60">Resend code</button>
                </div>
              )}

              {step === 'profile' && (
                <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
                  <p className="text-[#4d5460] sm:col-span-2">Your email is verified. Finish your profile once and it’s reused for every MIV event.</p>
                  <Field label="Full name" className="sm:col-span-2"><input autoFocus required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></Field>
                  <Field label="Phone / WhatsApp"><input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></Field>
                  <Field label="I am attending as"><Combobox value={role} onValueChange={setRole} options={ROLES} className={inputClass} /></Field>
                  <Field label="Church / ministry (optional)"><input value={church} onChange={(e) => setChurch(e.target.value)} className={inputClass} placeholder="Christ Life Assembly" /></Field>
                  <Field label="State / country (optional)"><input value={stateCountry} onChange={(e) => setStateCountry(e.target.value)} className={inputClass} placeholder="Oyo, Nigeria" /></Field>
                </div>
              )}

              {step === 'attendance' && event && (
                <div className="max-w-2xl">
                  <p className="text-sm font-semibold text-[#22262e]">Are you a member of The Men of Issachar Vision?</p>
                  <div className="mb-7 mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="MIV membership">
                    {[{ value: true, label: 'Yes, I’m an MIV member', hint: 'Part of an MIV chapter or network' }, { value: false, label: 'No, not yet', hint: 'Joining as a guest or delegate' }].map((option) => (
                      <button key={String(option.value)} type="button" role="radio" aria-checked={isMember === option.value} onClick={() => setIsMember(option.value)} className={`border-2 p-4 text-left transition ${isMember === option.value ? 'border-[#1460a1] bg-[#dceaf5]' : 'border-[#e4e7ec] bg-white'}`}>
                        <strong className="block">{option.label}</strong>
                        <span className="mt-1 block text-sm text-[#4d5460]">{option.hint}</span>
                      </button>
                    ))}
                  </div>
                  {event.attendance_options.length > 1 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {event.attendance_options.map((option) => (
                        <button key={option} type="button" aria-pressed={mode === option} onClick={() => setMode(option)} className={`border-2 p-4 text-left transition ${mode === option ? 'border-[#1460a1] bg-[#dceaf5]' : 'border-[#e4e7ec] bg-white'}`}>
                          <strong className="block">{option}</strong>
                          <span className="mt-1 block text-sm text-[#4d5460]">{/online/i.test(option) ? 'Join the livestream from anywhere.' : 'Be there in person.'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {event.day_options.length > 0 && (
                    <>
                      <p className="mt-7 text-sm font-semibold text-[#22262e]">Days you can come</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {event.day_options.map((day) => (
                          <button key={day} type="button" aria-pressed={days.includes(day)} onClick={() => setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])} className={`rounded-full px-4 py-2.5 text-sm font-bold ${days.includes(day) ? 'bg-[#1460a1] text-white' : 'border-2 border-[#c9ced6] bg-white text-[#4d5460]'}`}>{day}</button>
                        ))}
                      </div>
                    </>
                  )}
                  {event.offers_accommodation && !/online/i.test(mode) && (
                    <button type="button" aria-pressed={accommodation} onClick={() => setAccommodation(!accommodation)} className="mt-7 flex w-full items-center justify-between gap-4 border-2 border-[#e4e7ec] bg-white p-4 text-left">
                      <span><strong className="block">I need accommodation</strong><small className="mt-1 block text-[#4d5460]">We’ll share vetted lodging near the venue.</small></span>
                      <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${accommodation ? 'bg-[#1460a1]' : 'bg-[#c9ced6]'}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${accommodation ? 'translate-x-5' : ''}`} /></span>
                    </button>
                  )}
                  {event.offers_accommodation && accommodation && !/online/i.test(mode) && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Accommodation type">
                      {[{ value: 'free' as const, label: 'Free accommodation', hint: 'Shared hostel or dormitory provided for delegates. Limited spaces.' }, { value: 'paid' as const, label: 'Paid accommodation', hint: event.hotels.length ? `Hotels near the venue, ${event.hotels.length} option${event.hotels.length === 1 ? '' : 's'} on your dashboard. You pay the hotel.` : 'A hotel or lodge near the venue. You pay the hotel.' }].map((option) => (
                        <button key={option.value} type="button" role="radio" aria-checked={accommodationType === option.value} onClick={() => setAccommodationType(option.value)} className={`border-2 p-4 text-left transition ${accommodationType === option.value ? 'border-[#1460a1] bg-[#dceaf5]' : 'border-[#e4e7ec] bg-white'}`}>
                          <strong className="block">{option.label}</strong>
                          <span className="mt-1 block text-sm text-[#4d5460]">{option.hint}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === 'already' && event && (
                <p className="max-w-xl text-[#4d5460]">You’re already registered for <strong className="text-[#0c0d10]">{event.title}</strong>. Your ticket, programme and attending card are in your dashboard.</p>
              )}

              {step === 'done' && event && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#001428] px-5 py-4 text-[#faf6ec]">
                    <p className="text-sm text-[#bcd6ec]">Welcome{user ? `, ${user.name.split(' ')[0]}` : ''}! Your ticket for <strong className="text-white">{event.short_name}</strong></p>
                    {registration && <p className="text-xl font-bold tracking-wide">{registration.ticket_code}</p>}
                  </div>
                  <div className="mt-4"><RegistrationMilestones milestones={[
                    { key: 'account', label: 'Account created', done: true },
                    { key: 'email', label: 'Email verified', done: true },
                    { key: 'profile', label: 'Profile complete', done: true },
                    { key: 'registered', label: `Registered for ${event.short_name}`, done: true },
                    { key: 'photo', label: 'Photo on your card', done: user?.has_photo ?? false, hint: 'Add it below' },
                    { key: 'membership', label: isMember ? 'MIV member' : 'Membership noted', done: isMember !== null },
                  ]} /></div>
                  <p className="mb-4 mt-5 text-[#4d5460]">Add your photo to your <strong className="text-[#0c0d10]">I will be attending</strong> card and invite others. You can also do this later from your dashboard.</p>
                  <AttendingCardStudio compact event={event} name={user?.name ?? name} hasSavedPhoto={user?.has_photo ?? false} onPhotoSaved={() => setUser((current) => current ? { ...current, has_photo: true } : current)} />
                </div>
              )}

            </div>

            {signingIn ? (
              <div className="mt-7 grid gap-3">
                <button type="submit" disabled={submitting || step === 'loading'} className={`w-full px-7 py-[18px] text-lg font-bold text-white transition-colors duration-300 disabled:cursor-wait disabled:opacity-60 ${flow === 'login' ? 'bg-[#a82e26]' : 'bg-[#c8322a]'} hover:bg-[#06142b]`}>{submitting ? 'Please wait…' : submitLabel[step]}</button>
                {step === 'otp' && <button type="button" onClick={goBack} className="justify-self-center px-3 py-2 text-base font-bold text-[#0c4c8a] underline-offset-4 hover:underline">Use a different email</button>}
              </div>
            ) : (
              <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#e4e7ec] pt-5">
                {step === 'done' || step === 'already' ? <span /> : <button type="button" onClick={goBack} className="px-1 py-3 text-base font-bold text-[#0c4c8a]">Cancel</button>}
                {step !== 'missing' && <button type="submit" disabled={submitting} className="-skew-x-6 bg-[#c8322a] px-8 py-4 text-base font-bold text-white transition-colors duration-300 hover:bg-[#06142b] disabled:cursor-wait disabled:opacity-60">
                  <span className="block skew-x-6">{submitting ? 'Please wait…' : submitLabel[step]}</span>
                </button>}
              </div>
            )}
          </form>
        </section>
      </DialogContent>
    </Dialog>
  );
}

const inputClass = 'mt-2 w-full border-2 border-[#b8c3cf] bg-white px-4 py-3.5 text-[17px] font-normal text-[#0c0d10] outline-none transition focus:border-[#1460a1] focus:ring-2 focus:ring-[#1460a1]/25';

function Field({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return <label className={`block text-base font-semibold text-[#22262e] ${className}`}>{label}{children}</label>;
}

function stepList(flow: 'register' | 'login', event: MivEvent | null) {
  const eventStep = event ? [{ label: 'Event details', keys: ['attendance', 'already'] as Step[] }, { label: 'Your card', keys: ['done'] as Step[] }] : [];
  if (flow === 'login') {
    return [{ label: 'Your email', keys: ['loading', 'login', 'otp'] as Step[] }, ...eventStep];
  }
  return [
    { label: 'Your details', keys: ['loading', 'register'] as Step[] },
    { label: 'Verify email', keys: ['otp'] as Step[] },
    { label: 'About you', keys: ['profile'] as Step[] },
    ...eventStep,
  ];
}

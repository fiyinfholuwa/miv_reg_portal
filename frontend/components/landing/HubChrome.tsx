'use client';

import { errorMessage, toast } from '../../lib/toast';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiUrl } from '../../lib/api';
import { logout, openRegistration, useHasSession } from './hub-data';
import { useSiteContent } from '../../lib/site-content';
import { landingFonts } from './fonts';
import { Combobox } from '@/components/ui/combobox';

const navLinks = [
  { label: 'Home', href: '/#top' },
  { label: 'About MIV', href: '/#about' },
  { label: 'Events', href: '/events' },
  { label: 'Gallery', href: '/#gallery' },
  { label: 'Shop', href: '/shop' },
];

/** Opens the partner form overlay from anywhere on a hub page, optionally with a partnership type chosen. */
export function openPartner(type?: string) {
  window.dispatchEvent(new CustomEvent('open-partner-modal', { detail: { type } }));
}

function MenuIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
}

function AccountLink({ className, hasSession }: { className: string; hasSession: boolean }) {
  if (hasSession) return <Link href="/dashboard" className={className}>My dashboard</Link>;
  return <button type="button" onClick={() => openRegistration({ mode: 'login' })} className={className}>Log in</button>;
}

/** Listens for openPartner() and shows the partner form overlay. */
function PartnerModalHost() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<string>();
  useEffect(() => {
    const show = (event: Event) => { setType((event as CustomEvent<{ type?: string }>).detail?.type); setOpen(true); };
    window.addEventListener('open-partner-modal', show);
    return () => window.removeEventListener('open-partner-modal', show);
  }, []);
  return open ? <PartnerModal close={() => setOpen(false)} type={type} /> : null;
}

/**
 * Hub navigation, fixed to the top of the viewport. `overlay` starts
 * transparent over the hero photo and turns solid once the page scrolls;
 * `solid` is always dark and reserves its own height so inner-page content
 * does not slide underneath it. `compact` keeps the bar slim on the landing page.
 */
export function HubNav({ registerSlug = 'imlc', variant = 'overlay', compact = false }: { registerSlug?: string; variant?: 'overlay' | 'solid'; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const hasSession = useHasSession();
  const solid = variant === 'solid' || scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const partnerClass = 'transition hover:text-white';

  return (
    <>
      {variant === 'solid' && <div aria-hidden="true" className="h-[78px] lg:h-[96px]" />}
      <div data-hub-nav className="fixed inset-x-2.5 top-2.5 z-50 sm:inset-x-4 sm:top-4">
        <div className={`rounded-[26px] text-[#faf6ec] transition-colors duration-300 lg:rounded-[28px] ${solid ? 'bg-[#001428]/95 shadow-[0_10px_30px_rgba(0,20,40,.25)] backdrop-blur-md' : 'bg-transparent'}`}>
          <nav className={`relative flex items-center justify-between ${compact ? 'px-3 py-2.5 lg:px-6 lg:py-3' : 'px-[18px] py-[18px] lg:px-9 lg:py-[26px]'}`} aria-label="Main">
            <Link href="/" className="flex items-center gap-3 text-[#faf6ec]">
              <img src="/images/miv-logo.png" alt="MIV" className="h-[38px] w-[38px] object-contain lg:h-11 lg:w-11" />
              <span className="hidden text-[17px] font-bold leading-[1.1] sm:block">The Men of<br />Issachar Vision</span>
            </Link>
            <div className="hidden items-center gap-8 text-[15px] font-medium text-[#dceaf5] lg:flex">
              {navLinks.map((link) => <Link key={link.label} href={link.href} className="transition hover:text-white">{link.label}</Link>)}
              <button type="button" onClick={() => openPartner()} className={partnerClass}>Partner</button>
            </div>
            <div className="flex items-center gap-3">
              <AccountLink hasSession={hasSession} className="hidden text-[15px] font-semibold text-[#dceaf5] transition hover:text-white lg:inline" />
              {hasSession && <button type="button" onClick={() => void logout()} className="hidden rounded-full border border-white/25 px-[18px] py-2.5 text-sm font-bold text-[#faf6ec] transition hover:bg-white/10 lg:inline-flex">Log out</button>}
              {!hasSession && <button type="button" onClick={() => openRegistration({ event: registerSlug })} className="hidden rounded-full bg-[#a82e26] px-[22px] py-3 text-sm font-bold text-white transition hover:bg-[#8c1f1c] sm:inline-flex">Register Now</button>}
              <button type="button" onClick={() => setOpen(true)} className="grid h-[42px] w-[42px] place-items-center rounded-full bg-white/[.14] text-[#faf6ec] lg:hidden" aria-label="Open menu" aria-expanded={open}><MenuIcon /></button>
            </div>
          </nav>
        </div>
      </div>
      {open && (
        <div className="miv-hub-font fixed inset-0 z-[90] bg-[#001428]/70 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <div className="ml-auto flex h-full w-[min(100%,340px)] flex-col gap-2 bg-[#001428] p-6 text-[#faf6ec]" role="dialog" aria-modal="true" aria-label="Menu" onClick={(event) => event.stopPropagation()}>
            <header className="mb-6 flex items-center justify-between">
              <img src="/images/miv-logo.png" alt="MIV" className="h-10 w-10 object-contain" />
              <button type="button" onClick={() => setOpen(false)} className="grid h-[42px] w-[42px] place-items-center rounded-full bg-white/[.14] text-2xl leading-none" aria-label="Close menu">×</button>
            </header>
            {navLinks.map((link) => <Link key={link.label} href={link.href} onClick={() => setOpen(false)} className="border-b border-white/10 py-3 text-lg font-semibold">{link.label}</Link>)}
            <button type="button" onClick={() => { setOpen(false); openPartner(); }} className="border-b border-white/10 py-3 text-left text-lg font-semibold">Partner</button>
            <AccountLink hasSession={hasSession} className="border-b border-white/10 py-3 text-left text-lg font-semibold" />
            {hasSession && <button type="button" onClick={() => { setOpen(false); void logout(); }} className="mt-6 rounded-full border border-white/25 py-[15px] text-[15px] font-bold text-[#faf6ec]">Log out</button>}
            {!hasSession && <button type="button" onClick={() => { setOpen(false); openRegistration({ event: registerSlug }); }} className="mt-6 rounded-full bg-[#a82e26] py-[15px] text-[15px] font-bold text-white">Register Now</button>}
          </div>
        </div>
      )}
      <PartnerModalHost />
    </>
  );
}

const footerLink = 'inline-block py-1.5 text-left underline-offset-[5px] transition-colors hover:text-white hover:underline';
const footerHeading = 'm-0 mb-2 text-base font-semibold text-white';

export function HubFooter() {
  const { contact } = useSiteContent();
  const hasSession = useHasSession();
  return (
    <footer className={`${landingFonts} overflow-hidden bg-[#06142b] text-[#b9cbe0]`}>
      <div className="mx-auto w-full max-w-[1440px] px-5 pt-14 sm:px-10 lg:px-[72px] lg:pt-20">
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,.7fr)_minmax(0,.9fr)_minmax(0,1.5fr)] lg:gap-x-12">
          <div className="flex flex-col items-start gap-5 sm:col-span-2 lg:col-span-1">
            <img src="/images/miv-logo.png" alt="The Men of Issachar Vision" width={72} height={72} className="h-[72px] w-[72px] object-contain" />
            <blockquote className="m-0 max-w-[380px]">
              <p className="m-0 font-[family-name:var(--font-quote)] text-[27px] italic leading-[1.25] text-white [text-wrap:balance]">Men who understood the times and knew what Israel should do.</p>
              <cite className="mt-2 block text-[15px] not-italic">1 Chronicles 12:32</cite>
            </blockquote>
          </div>
          <nav aria-label="Footer">
            <h2 className={footerHeading}>Explore</h2>
            <ul className="m-0 list-none p-0 text-base">
              {navLinks.slice(1).map((link) => <li key={link.href}><Link href={link.href} className={footerLink}>{link.label}</Link></li>)}
            </ul>
          </nav>
          <div>
            <h2 className={footerHeading}>Take part</h2>
            <ul className="m-0 list-none p-0 text-base">
              <li><Link href="/events" className={footerLink}>Register for an event</Link></li>
              <li><button type="button" onClick={() => openPartner()} className={footerLink}>Partner with us</button></li>
              <li><AccountLink className={footerLink} hasSession={hasSession} /></li>
            </ul>
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <h2 className={footerHeading}>Contact</h2>
            <address className="flex flex-col items-start text-base not-italic">
              {contact.email && <a href={`mailto:${contact.email}`} className={`${footerLink} break-all`}>{contact.email}</a>}
              {contact.phone && <a href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`} className={footerLink}>{contact.phone}</a>}
              {contact.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`} target="_blank" rel="noopener noreferrer" className={`${footerLink} max-w-[300px] leading-[1.55]`}>{contact.address}<span className="sr-only"> (opens a map in a new tab)</span></a>}
            </address>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-white/15 pt-5 text-[15px] lg:mt-16">
          <span>{contact.copyright}</span>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })} className={footerLink}>Back to top</button>
        </div>
      </div>
      {/* The full name closes the page edge to edge, in the hero's lettering. */}
      <div aria-hidden="true" className="miv-footer-name mt-4 select-none whitespace-nowrap text-center font-display text-[8.1vw] uppercase leading-[1.1]"><span className="miv-footer-face">The Men of Issachar Vision</span></div>
    </footer>
  );
}

export function PartnerModal({ close, type }: { close: () => void; type?: string }) {
  const partnerTypes = useSiteContent().partner.types;
  const [form, setForm] = useState({ name: '', email: '', phone: '', organization: '', type: type ?? partnerTypes[1] ?? partnerTypes[0] ?? 'Partner', message: '' });
  const [saving, setSaving] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [close]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { type, message, ...rest } = form;
      const response = await fetch(apiUrl('/partner-inquiries'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rest, message: `${type}: ${message}` }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'We could not send your enquiry.');
      toast.success(data.message || 'The partnership team will contact you shortly.', { title: 'Enquiry sent' });
      close();
    } catch (error) {
      toast.error(errorMessage(error, 'We could not send your enquiry.'));
    } finally {
      setSaving(false);
    }
  };

  const field = 'mt-2 w-full rounded-xl border-[1.5px] border-[#c9ced6] bg-white px-4 py-3 text-base font-normal normal-case tracking-normal text-[#0c0d10] outline-none focus:border-[#1460a1]';
  const label = 'text-sm font-semibold text-[#22262e]';

  return (
    <div className="miv-hub-font fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#001428]/45 p-4 backdrop-blur-[3px]" role="dialog" aria-modal="true" aria-labelledby="partner-title" onClick={close}>
      <form onSubmit={submit} onClick={(event) => event.stopPropagation()} className="relative w-full max-w-2xl rounded-[24px] bg-[#faf6ec] p-6 shadow-2xl sm:p-9">
        <button type="button" onClick={close} className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full border border-[#c9ced6] text-xl text-[#4d5460]" aria-label="Close partner form">×</button>
        <span className="text-[15px] font-semibold text-[#a82e26]">Partnership</span>
        <h2 id="partner-title" className="mt-2 pr-10 text-[32px] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0c0d10] sm:text-[40px]">Partner with the vision</h2>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#4d5460]">Tell us how you would like to stand with MIV and the partnership team will follow up.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className={label}>Full name<input required value={form.name} onChange={(event) => update('name', event.target.value)} className={field} placeholder="Your name" /></label>
          <label className={label}>Phone / WhatsApp<input value={form.phone} onChange={(event) => update('phone', event.target.value)} className={field} placeholder="+234 …" /></label>
          <label className={label}>Email<input required type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className={field} placeholder="you@example.com" /></label>
          <label className={label}>Partnership type<Combobox value={form.type} onValueChange={(value) => update('type', value)} options={partnerTypes} contentClassName="miv-hub-font" className={field} /></label>
          <label className={`${label} sm:col-span-2`}>Organization (optional)<input value={form.organization} onChange={(event) => update('organization', event.target.value)} className={field} /></label>
          <label className={`${label} sm:col-span-2`}>Message<textarea required value={form.message} onChange={(event) => update('message', event.target.value)} className={`${field} min-h-28`} placeholder="How would you like to partner?" /></label>
        </div>
        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className="rounded-full bg-[#8c1f1c] px-7 py-4 text-[15px] font-bold text-white transition hover:bg-[#6f0000] disabled:opacity-60">{saving ? 'Sending…' : 'Send enquiry →'}</button>
        </div>
      </form>
    </div>
  );
}

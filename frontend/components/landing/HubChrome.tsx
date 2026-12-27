'use client';

import { errorMessage, toast } from '../../lib/toast';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiUrl } from '../../lib/api';
import { logout, openRegistration, useHasSession } from './hub-data';
import { useSiteContent } from '../../lib/site-content';
import { landingFonts } from './fonts';
import { Combobox } from '@/components/ui/combobox';
import { photoSet } from '../../lib/photos';
import { Dialog, DialogCloseButton, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetCloseButton, SheetContent, SheetTitle } from '@/components/ui/sheet';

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

function AccountLink({ className, hasSession, registerSlug }: { className: string; hasSession: boolean; registerSlug: string }) {
  if (hasSession) return <Link href="/dashboard" className={className}>My dashboard</Link>;
  return <button type="button" onClick={() => openRegistration({ mode: 'login', registerEvent: registerSlug })} className={className}>Log in</button>;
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
              <AccountLink registerSlug={registerSlug} hasSession={hasSession} className="hidden text-[15px] font-semibold text-[#dceaf5] transition hover:text-white lg:inline" />
              {hasSession && <button type="button" onClick={() => void logout()} className="hidden rounded-full border border-white/25 px-[18px] py-2.5 text-sm font-bold text-[#faf6ec] transition hover:bg-white/10 lg:inline-flex">Log out</button>}
              {!hasSession && <button type="button" onClick={() => openRegistration({ event: registerSlug })} className="hidden rounded-full bg-[#a82e26] px-[22px] py-3 text-sm font-bold text-white transition hover:bg-[#8c1f1c] sm:inline-flex">Register Now</button>}
              <button type="button" onClick={() => setOpen(true)} className="grid h-[42px] w-[42px] place-items-center rounded-full bg-white/[.14] text-[#faf6ec] lg:hidden" aria-label="Open menu" aria-expanded={open}><MenuIcon /></button>
            </div>
          </nav>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="miv-hub-font gap-2 bg-[#06142b] p-6 text-[#faf6ec] lg:hidden">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <header className="mb-6 flex items-center justify-between">
              <img src="/images/miv-logo.png" alt="MIV" className="h-10 w-10 object-contain" />
              <SheetCloseButton label="Close menu" className="bg-white/[.14] text-white hover:bg-white hover:text-[#06142b]" />
            </header>
            {navLinks.map((link) => <Link key={link.label} href={link.href} onClick={() => setOpen(false)} className="border-b border-white/10 py-3 text-lg font-semibold">{link.label}</Link>)}
            <button type="button" onClick={() => { setOpen(false); openPartner(); }} className="border-b border-white/10 py-3 text-left text-lg font-semibold">Partner</button>
            <AccountLink registerSlug={registerSlug} hasSession={hasSession} className="border-b border-white/10 py-3 text-left text-lg font-semibold" />
            {hasSession && <button type="button" onClick={() => { setOpen(false); void logout(); }} className="mt-6 rounded-full border border-white/25 py-[15px] text-[15px] font-bold text-[#faf6ec]">Log out</button>}
            {!hasSession && <button type="button" onClick={() => { setOpen(false); openRegistration({ event: registerSlug }); }} className="mt-6 rounded-full bg-[#a82e26] py-[15px] text-[15px] font-bold text-white">Register Now</button>}
        </SheetContent>
      </Sheet>
      <PartnerModalHost />
    </>
  );
}

const footerLink = 'inline-block py-1.5 text-left underline-offset-[5px] transition-colors hover:text-white hover:underline';
const footerHeading = 'm-0 mb-2 text-base font-semibold text-white';

export function HubFooter({ registerSlug = 'imlc' }: { registerSlug?: string }) {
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
              <li><AccountLink registerSlug={registerSlug} className={footerLink} hasSession={hasSession} /></li>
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

const partnerPhoto = '/images/photos/hd/pray-over-1600.webp';

export function PartnerModal({ close, type }: { close: () => void; type?: string }) {
  const partnerTypes = useSiteContent().partner.types;
  const [form, setForm] = useState({ name: '', email: '', phone: '', organization: '', type: type ?? partnerTypes[1] ?? partnerTypes[0] ?? 'Partner', message: '' });
  const [saving, setSaving] = useState(false);
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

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

  const field = 'mt-1.5 w-full border-[1.5px] border-[#b8c3cf] bg-white px-4 py-3 text-base font-normal text-[#0c0d10] outline-none focus:border-[#1460a1]';
  const label = 'text-sm font-semibold text-[#22262e]';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent aria-describedby="partner-note" className={`miv-hub-font ${landingFonts} overflow-hidden rounded-t-[1.5rem] bg-[#faf6ec] sm:max-w-2xl sm:rounded-none lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]`}>
        <div className="relative hidden bg-[#b32a23] lg:block">
          <img src={partnerPhoto} {...photoSet(partnerPhoto, '1000px')} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(120,22,17,.92),transparent_55%)]" />
          <p className="absolute inset-x-8 bottom-8 m-0 font-[family-name:var(--font-quote)] text-[30px] italic leading-[1.2] text-white [text-wrap:balance]">Stand with MIV to train leaders and reach the unreached.</p>
        </div>
        <form onSubmit={submit} className="relative p-6 pb-[max(env(safe-area-inset-bottom),24px)] sm:p-9">
        <DialogCloseButton label="Close partner form" className="absolute right-5 top-5 bg-[#e9edf2]" />
        <DialogTitle className="m-0 pr-12 !font-display text-[32px] font-normal uppercase leading-[1.1] text-[#00203f] sm:text-[42px]">Partner with the vision</DialogTitle>
        <DialogDescription id="partner-note" className="m-0 mt-2 max-w-xl text-base leading-[1.55] text-[#4d5460]">Tell us how you would like to stand with MIV and the partnership team will follow up.</DialogDescription>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className={label}>Full name<input required value={form.name} onChange={(event) => update('name', event.target.value)} className={field} placeholder="Your name" /></label>
          <label className={label}>Phone / WhatsApp<input value={form.phone} onChange={(event) => update('phone', event.target.value)} className={field} placeholder="+234 …" /></label>
          <label className={label}>Email<input required type="email" value={form.email} onChange={(event) => update('email', event.target.value)} className={field} placeholder="you@example.com" /></label>
          <label className={label}>Partnership type<Combobox value={form.type} onValueChange={(value) => update('type', value)} options={partnerTypes} contentClassName="miv-hub-font" className={field} /></label>
          <label className={`${label} sm:col-span-2`}>Organization (optional)<input value={form.organization} onChange={(event) => update('organization', event.target.value)} className={field} /></label>
          <label className={`${label} sm:col-span-2`}>Message<textarea required value={form.message} onChange={(event) => update('message', event.target.value)} className={`${field} min-h-28`} placeholder="How would you like to partner?" /></label>
        </div>
        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className="-skew-x-6 bg-[#c8322a] px-8 py-4 font-bold text-white transition-colors duration-300 hover:bg-[#06142b] disabled:opacity-60"><span className="block skew-x-6">{saving ? 'Sending…' : 'Send enquiry'}</span></button>
        </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { EventPartner, fetchEvent } from '../../lib/events';

/**
 * "Our partners" strip for an event page: published partners for this event
 * plus those shared by every event, in tier order. Renders nothing when the
 * event has no partners.
 */
export default function EventPartners({ slug, className = '' }: { slug: string; className?: string }) {
  const [partners, setPartners] = useState<EventPartner[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchEvent(slug).then((event) => { if (!cancelled) setPartners(event.partners ?? []); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [slug]);

  if (partners.length === 0) return null;
  const tiers = [...new Set(partners.map((partner) => partner.tier))];

  return (
    <section className={`px-5 py-14 sm:px-10 sm:py-20 lg:px-[72px] ${className}`} aria-labelledby={`partners-${slug}`}>
      <p className="m-0 text-sm font-semibold text-[#a82e26]">With thanks to</p>
      <h2 id={`partners-${slug}`} className="m-0 mt-2 text-[32px] font-semibold tracking-[-0.02em] text-[#0c0d10] sm:text-[44px]">Our partners</h2>
      <div className="mt-8 grid gap-9">
        {tiers.map((tier) => (
          <div key={tier}>
            <h3 className="m-0 text-xs font-bold uppercase tracking-[.16em] text-[#4d5460]">{tier}</h3>
            <ul className={`m-0 mt-3 grid list-none gap-3 p-0 ${tier === 'Headline' ? 'sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
              {partners.filter((partner) => partner.tier === tier).map((partner) => {
                const body = (
                  <>
                    <span className={`grid w-full place-items-center rounded-xl bg-white ${tier === 'Headline' ? 'h-32' : 'h-20'}`}>
                      {partner.logo ? <img src={partner.logo} alt={partner.name} className="max-h-[80%] max-w-[80%] object-contain" /> : <span className="px-3 text-center text-lg font-bold text-[#0c0d10]">{partner.name}</span>}
                    </span>
                    <span className="mt-2 block text-sm font-semibold text-[#0c0d10]">{partner.name}</span>
                    {partner.description && tier === 'Headline' && <span className="mt-1 block text-sm leading-6 text-[#4d5460]">{partner.description}</span>}
                  </>
                );
                return (
                  <li key={partner.name} className="rounded-2xl border border-[#e4e7ec] bg-[#faf6ec] p-3">
                    {partner.website ? <a href={partner.website} target="_blank" rel="noreferrer noopener" className="block">{body}</a> : body}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

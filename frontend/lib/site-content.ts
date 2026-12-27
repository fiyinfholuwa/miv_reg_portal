'use client';

import { useEffect, useState } from 'react';
import { apiUrl } from './api';

/**
 * Landing page copy and media. Admins edit each section in the admin
 * dashboard (Landing page); anything never saved falls back to these
 * defaults, so the site always renders.
 */
const photo = (name: string, width = 1600) => `/images/photos/hd/${name}-${width}.webp`;

export const defaultSiteContent = {
  hero: {
    eyebrow: 'Conferences, retreats & gatherings of MIV',
    title: 'Raising kingdom‑minded leaders',
    subtitle: 'Every MIV conference, retreat and leadership gathering in one place. Find your next event and register.',
    image: photo('nations-abuja', 2560),
    image_mobile: photo('nations-abuja'),
    primary_label: 'Register Now',
    secondary_label: 'View all events',
  },
  about: {
    eyebrow: 'About MIV',
    lead: 'MIV organizes interdenominational leadership conferences for Christian leaders in all spheres of influence',
    body: 'including government executives, captains of industries, religious leaders, traditional rulers, and emerging leaders to equip them for kingdom-minded leadership.',
    image_1: photo('worship-hands', 2560),
    image_2: photo('preach-lights', 2560),
    link_label: 'More about MIV',
    link_url: 'https://menofissacharvision.com/about.html',
  },
  stats: {
    heading: 'A ministry raising leaders since 1989.',
    subheading: 'Ministers, young leaders, royal fathers and families gather with MIV every year.',
    items: [
      { value: '1989', label: 'Year MIV commenced' },
      { value: '37th', label: 'Edition of IMLC' },
      { value: '2,000+', label: 'Attendees yearly' },
    ],
  },
  events: {
    eyebrow: 'Events',
    heading: 'Gatherings for every leader and home.',
    subheading: 'Featured gatherings. See the full calendar of conferences, retreats and outreaches on the events page.',
  },
  hosts: {
    eyebrow: 'The President & vice-President',
    name: 'Rev. Samson & Stella Ajetomobi',
    paragraphs: [
      'Rev. Samson and Rev. Stella Ajetomobi are dedicated ministers of the Gospel and visionary leaders with a shared passion for advancing God’s Kingdom, developing leaders, and strengthening families. Rev. Samson is the President of The Men of Issachar Vision Incorporated (MIV), founded in 1989, and Overseer of the Redemption Faith Churches.',
      'Rev. Stella Ajetomobi, Vice President of MIV, is a gifted teacher and prophetic minister with a passion for Christian character, discipleship, and missions, and host of Back to Bethel Retreats. Together, they have devoted their lives to ministry, leadership development, and building godly homes.',
    ],
    // Optional. Without an image the section shows the two individual portraits.
    image: '',
    link_label: 'Read full profiles',
    link_url: 'https://menofissacharvision.com/',
  },
  gallery: {
    heading: 'Moments from past events, in pictures and video',
    subheading: 'Worship, teaching and fellowship from across MIV gatherings.',
    items: [
      { image: photo('crowd-stage'), event: null, caption: "Open-air crusade" },
      { image: photo('collage-royal'), event: 'royal', caption: "Royal Fathers gather" },
      { image: photo('worship-crowd'), event: null, caption: "Worship" },
      { image: photo('stella-prays'), event: null, caption: "Rev. Stella Ajetomobi praying" },
      { image: photo('preach-lights'), event: null, caption: "Rev. Samson Ajetomobi preaching" },
      { image: photo('praise-women'), event: null, caption: "Praise on the field" },
      { image: photo('collage-academic'), event: 'academic', caption: "Academic Summit & Banquet" },
      { image: photo('mission-teaching'), event: 'missions', caption: "Teaching outdoors" },
      { image: photo('visit-airforce'), event: 'armed', caption: "Visit to the Air Force" },
      { image: photo('choir'), event: null, caption: "The choir" },
      { image: photo('mission-community'), event: 'missions', caption: "With a mission community" },
      { image: photo('pray-over'), event: null, caption: "Prayer for a couple" },
      { image: photo('teach-raise'), event: null, caption: "Teaching session" },
      { image: photo('crowd-point'), event: null, caption: "Calling a crowd to Christ" },
    ] as GalleryItem[],
  },
  shop: {
    eyebrow: 'Shop',
    heading: 'Wear the vision',
  },
  partner: {
    heading: 'Partner with the vision',
    body: 'Stand with MIV to train leaders, host conferences and reach the unreached. Give once or partner monthly, and you share in every life touched through the vision.',
    // Optional. Without an image the section lists the partnership types.
    image: '',
    button_label: 'Partner with us',
    types: ['Prayer partner', 'Financial partner', 'Conference sponsor', 'Volunteer & media'],
  },
  contact: {
    email: 'mivmandate2010@gmail.com',
    phone: '0808 085 4818',
    address: 'Leadership and Missions Conference Centre Olororo, Ojoo Ibadan, Nigeria',
    copyright: '© 2027 The Men of Issachar Vision Inc.',
  },
};

export type GalleryItem = { image: string; caption: string; event?: string | null; video_url?: string | null; duration?: string | null };
export type SiteContent = typeof defaultSiteContent;
export type SiteSection = keyof SiteContent;

/** Saved sections override defaults field by field; empty strings keep the default. */
export function mergeSiteContent(saved: Partial<Record<SiteSection, Record<string, unknown>>>): SiteContent {
  const merged = { ...defaultSiteContent } as Record<SiteSection, Record<string, unknown>>;
  (Object.keys(defaultSiteContent) as SiteSection[]).forEach((section) => {
    const values = saved[section];
    if (!values) return;
    const next = { ...merged[section] };
    Object.entries(values).forEach(([key, value]) => {
      if (value === null || value === '' || value === undefined) return;
      next[key] = value;
    });
    merged[section] = next;
  });
  return merged as unknown as SiteContent;
}

let cache: Promise<SiteContent> | null = null;

/** Saved content from the API, merged with defaults. Fetched once per page load. */
export function loadSiteContent(force = false): Promise<SiteContent> {
  if (!cache || force) {
    cache = fetch(apiUrl('/site-content'), { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : { content: {} }))
      .then((data) => mergeSiteContent(data.content ?? {}))
      .catch(() => defaultSiteContent);
  }
  return cache;
}

export function useSiteContent(): SiteContent {
  const [content, setContent] = useState<SiteContent>(defaultSiteContent);
  useEffect(() => {
    let active = true;
    void loadSiteContent().then((loaded) => { if (active) setContent(loaded); });
    return () => { active = false; };
  }, []);
  return content;
}

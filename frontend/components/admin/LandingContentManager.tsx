'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Plus, X, ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { defaultSiteContent, loadSiteContent, type GalleryItem, type SiteContent, type SiteSection } from '../../lib/site-content';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, ImageInput, SaveBar, input } from './adminUi';
import { Combobox } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

const SECTIONS: { key: SiteSection; label: string; hint: string }[] = [
  { key: 'hero', label: 'Hero', hint: 'The first screen: headline, photo and buttons. The “Next event” cards update automatically from your events.' },
  { key: 'about', label: 'About', hint: 'Who MIV is, with two photos and a link.' },
  { key: 'stats', label: 'Stats', hint: 'The dark band of big numbers. Up to 6.' },
  { key: 'events', label: 'Events heading', hint: 'Heading above the featured events. Choose which events are featured on the Events page.' },
  { key: 'hosts', label: 'Leadership', hint: 'The President & Vice-President section.' },
  { key: 'gallery', label: 'Gallery', hint: 'Photos and videos in the curved reel. Link a tile to a video to make it playable.' },
  { key: 'shop', label: 'Shop heading', hint: 'Heading above the products. Products themselves are managed under Shop products.' },
  { key: 'partner', label: 'Partner', hint: 'The partnership band and the options in the partner form.' },
  { key: 'contact', label: 'Contact & footer', hint: 'Shown in the footer on every public page.' },
];

/** Text list editor used for paragraphs and partner types. */
function ListEditor({ items, onChange, placeholder, multiline = false, max }: { items: string[]; onChange: (items: string[]) => void; placeholder: string; multiline?: boolean; max: number }) {
  return (
    <div className="grid gap-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          {multiline
            ? <Textarea value={item} onChange={(event) => onChange(items.map((value, position) => position === index ? event.target.value : value))} className="min-h-24" placeholder={placeholder} />
            : <Input value={item} onChange={(event) => onChange(items.map((value, position) => position === index ? event.target.value : value))} placeholder={placeholder} />}
          <Button type="button" onClick={() => onChange(items.filter((_, position) => position !== index))} variant="ghost" size="icon" className="shrink-0 text-destructive hover:text-destructive" aria-label="Remove"><X /></Button>
        </div>
      ))}
      {items.length < max && <Button type="button" onClick={() => onChange([...items, ''])} variant="outline" size="sm" className="justify-self-start"><Plus />Add</Button>}
    </div>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <Card className="p-5 grid gap-4 md:grid-cols-2">{children}</Card>;
}

export default function LandingContentManager() {
  const [content, setContent] = useState<SiteContent>(defaultSiteContent);
  const [section, setSection] = useState<SiteSection>('hero');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [events, setEvents] = useState<{ slug: string; short_name: string }[]>([]);

  useEffect(() => {
    void loadSiteContent(true).then(setContent).finally(() => setLoading(false));
    void api('/admin/events').then((data) => setEvents(data.events)).catch(() => undefined);
  }, []);

  // Typed helpers to edit the current section.
  const value = content[section] as Record<string, unknown>;
  const set = (field: string, next: unknown) => setContent((current) => ({ ...current, [section]: { ...current[section], [field]: next } }));
  const text = (field: string) => (value[field] as string | null | undefined) ?? '';
  const textInput = (field: string, title: string, placeholder = '', wide = false) => <Field title={title} className={wide ? 'md:col-span-2' : ''}><Input value={text(field)} onChange={(event) => set(field, event.target.value)} placeholder={placeholder} /></Field>;
  const textArea = (field: string, title: string, wide = true) => <Field title={title} className={wide ? 'md:col-span-2' : ''}><Textarea value={text(field)} onChange={(event) => set(field, event.target.value)} className="min-h-24" /></Field>;
  const image = (field: string, title: string, aspect = 'aspect-video') => <Field title={title} className={aspect === 'aspect-video' ? '' : 'max-w-[260px]'}><ImageInput value={text(field)} onChange={(url) => set(field, url)} aspect={aspect} /></Field>;

  const save = async () => {
    setSaving(true);
    try {
      // Drop blank list entries (empty paragraphs, partner types) before saving.
      const payload = Object.fromEntries(Object.entries(content[section]).map(([key, item]) => [key, Array.isArray(item) && item.every((entry) => typeof entry === 'string') ? (item as string[]).map((entry) => entry.trim()).filter(Boolean) : item]));
      await api(`/admin/site-content/${section}`, { method: 'PUT', body: JSON.stringify(payload) });
      void loadSiteContent(true);
      toast.success(`${SECTIONS.find((item) => item.key === section)?.label} updated on the website.`);
    } catch (error) { toast.error(errorMessage(error, 'Could not save this section.')); } finally { setSaving(false); }
  };

  const reset = () => {
    setContent((current) => ({ ...current, [section]: defaultSiteContent[section] }));
    toast.info('Restored the original content. Save to publish it.');
  };

  if (loading) return <Skeleton className="h-64" />;
  const meta = SECTIONS.find((item) => item.key === section)!;

  return (
    <div className="grid gap-5 xl:grid-cols-[190px_minmax(0,1fr)]">
      <nav className="no-scrollbar flex gap-1.5 overflow-x-auto xl:flex-col xl:overflow-visible" aria-label="Landing page sections">
        {SECTIONS.map((item) => <Button key={item.key} variant="ghost" onClick={() => setSection(item.key)} aria-current={section === item.key ? 'page' : undefined} className={cn('shrink-0 justify-start', section === item.key ? 'bg-secondary' : 'font-normal text-muted-foreground')}>{item.label}</Button>)}
        <Button variant="ghost" asChild className="shrink-0 justify-start xl:mt-3"><a href="/" target="_blank" rel="noreferrer">View website<ExternalLink /></a></Button>
      </nav>

      <div className="grid content-start gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-2xl text-sm text-muted-foreground">{meta.hint}</p>
          <Button type="button" onClick={reset} variant="outline" size="sm">Restore original</Button>
        </div>

        {section === 'hero' && <Grid>
          {textInput('title', 'Headline', '', true)}
          {textInput('eyebrow', 'Small line above headline', '', true)}
          {textArea('subtitle', 'Intro text (desktop)')}
          {textInput('primary_label', 'Main button')}
          {textInput('secondary_label', 'Second button')}
          {image('image', 'Background photo (desktop)')}
          {image('image_mobile', 'Background photo (phones)', 'aspect-[3/4]')}
        </Grid>}

        {section === 'about' && <Grid>
          {textInput('eyebrow', 'Label')}
          <div />
          {textArea('lead', 'Opening sentence (dark text)')}
          {textArea('body', 'Continuation (grey text)')}
          {image('image_1', 'Photo 1')}
          {image('image_2', 'Photo 2')}
          {textInput('link_label', 'Button text')}
          {textInput('link_url', 'Button link', 'https://… or /events')}
        </Grid>}

        {section === 'stats' && <div className="grid gap-4">
          <Grid>{textInput('heading', 'Heading', '', true)}{textArea('subheading', 'Text beside the heading')}</Grid>
          <Card className="p-5 grid gap-2">
            {content.stats.items.map((item, index) => (
              <div key={index} className="grid grid-cols-[120px_minmax(0,1fr)_auto] gap-2">
                <Input value={item.value} onChange={(event) => set('items', content.stats.items.map((stat, position) => position === index ? { ...stat, value: event.target.value } : stat))} className="font-semibold" placeholder="37th" aria-label="Number" />
                <Input value={item.label} onChange={(event) => set('items', content.stats.items.map((stat, position) => position === index ? { ...stat, label: event.target.value } : stat))} placeholder="What it means" aria-label="Label" />
                <Button type="button" onClick={() => set('items', content.stats.items.filter((_, position) => position !== index))} variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label="Remove stat"><X /></Button>
              </div>
            ))}
            {content.stats.items.length < 6 && <Button type="button" onClick={() => set('items', [...content.stats.items, { value: '', label: '' }])} variant="outline" size="sm" className="justify-self-start"><Plus />Add stat</Button>}
          </Card>
        </div>}

        {section === 'events' && <Grid>{textInput('eyebrow', 'Label')}{textInput('heading', 'Heading')}{textArea('subheading', 'Text beside the heading')}</Grid>}

        {section === 'hosts' && <div className="grid gap-4">
          <Grid>
            {textInput('name', 'Name(s)', '', true)}
            {textInput('eyebrow', 'Title / role', '', true)}
            {image('image', 'Photo', 'aspect-[4/5]')}
            <div className="grid content-start gap-4">{textInput('link_label', 'Button text')}{textInput('link_url', 'Button link', 'https://…')}</div>
          </Grid>
          <Card className="p-5"><span className="mb-3 block text-sm font-medium">Biography paragraphs</span><ListEditor items={content.hosts.paragraphs} onChange={(items) => set('paragraphs', items)} placeholder="Paragraph" multiline max={5} /></Card>
        </div>}

        {section === 'gallery' && <div className="grid gap-4">
          <Grid>{textInput('heading', 'Heading', '', true)}{textArea('subheading', 'Text under heading')}</Grid>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {content.gallery.items.map((item, index) => {
              const update = (patch: Partial<GalleryItem>) => set('items', content.gallery.items.map((tile, position) => position === index ? { ...tile, ...patch } : tile));
              return (
                <Card key={index} className="p-5 grid gap-2.5">
                  <ImageInput value={item.image} onChange={(url) => update({ image: url })} aspect="aspect-[4/5]" />
                  <Input value={item.caption} onChange={(event) => update({ caption: event.target.value })} placeholder="Caption" />
                  <Combobox value={item.event ?? ''} onValueChange={(slug) => update({ event: slug || null })} options={[{ value: '', label: 'No event' }, ...events.map((event) => ({ value: event.slug, label: event.short_name }))]} searchPlaceholder="Search events" className={input} aria-label="Event" />
                  <Input value={item.video_url ?? ''} onChange={(event) => update({ video_url: event.target.value || null })} placeholder="Video link (optional)" />
                  {item.video_url && <Input value={item.duration ?? ''} onChange={(event) => update({ duration: event.target.value || null })} placeholder="Length, e.g. 1:48" />}
                  <div className="flex gap-2">
                    <Button type="button" disabled={index === 0} onClick={() => { const items = [...content.gallery.items]; [items[index - 1], items[index]] = [items[index], items[index - 1]]; set('items', items); }} variant="outline" size="sm" className="flex-1" aria-label="Move earlier"><ArrowLeft /></Button>
                    <Button type="button" disabled={index === content.gallery.items.length - 1} onClick={() => { const items = [...content.gallery.items]; [items[index + 1], items[index]] = [items[index], items[index + 1]]; set('items', items); }} variant="outline" size="sm" className="flex-1" aria-label="Move later"><ArrowRight /></Button>
                    <Button type="button" onClick={() => set('items', content.gallery.items.filter((_, position) => position !== index))} variant="ghost" size="sm" className="flex-1 text-destructive hover:text-destructive">Remove</Button>
                  </div>
                </Card>
              );
            })}
            <Button type="button" variant="outline" onClick={() => set('items', [...content.gallery.items, { image: '', caption: '', event: null, video_url: null, duration: null }])} className="min-h-[220px] h-full rounded-xl border-dashed shadow-none"><Plus />Add photo or video</Button>
          </div>
        </div>}

        {section === 'shop' && <Grid>{textInput('eyebrow', 'Label')}{textInput('heading', 'Heading')}</Grid>}

        {section === 'partner' && <div className="grid gap-4">
          <Grid>{textInput('heading', 'Heading', '', true)}{textArea('body', 'Text')}{textInput('button_label', 'Button text')}<div />{image('image', 'Photo')}</Grid>
          <Card className="p-5"><span className="mb-3 block text-sm font-medium">Partnership types in the form</span><ListEditor items={content.partner.types} onChange={(items) => set('types', items)} placeholder="e.g. Prayer partner" max={10} /></Card>
        </div>}

        {section === 'contact' && <Grid>{textInput('email', 'Email')}{textInput('phone', 'Phone')}{textArea('address', 'Address')}{textInput('copyright', 'Copyright line', '', true)}</Grid>}

        <SaveBar saving={saving} onSave={() => void save()} note="Saving publishes this section on the website immediately." />
      </div>
    </div>
  );
}

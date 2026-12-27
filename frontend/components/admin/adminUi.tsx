'use client';

import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff, ImagePlus } from 'lucide-react';
import { errorMessage, toast } from '../../lib/toast';
import { uploadImage } from './adminApi';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

/** Makes a Combobox trigger match Input. */
export { comboInput as input } from '../dashboard/ui';
/** Look of a picked option in a ToggleGroup. */
export { choice } from '../dashboard/ui';

/** A labelled control. The label wraps it, so no id is needed. */
export function Field({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return <label className={cn('grid content-start gap-2', className)}><span className="text-sm font-medium leading-none">{title}</span>{children}</label>;
}

/** An on/off setting with a line explaining what it does. */
export function SwitchRow({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-6">
      <span><span className="block text-sm font-medium leading-snug">{label}</span>{hint && <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">{hint}</span>}</span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </label>
  );
}

/** Related numbers side by side in one panel. */
export function Stats({ items }: { items: { label: string; value: ReactNode; note?: ReactNode; active?: boolean }[] }) {
  return (
    <Card className="overflow-hidden">
      <dl className="m-0 grid grid-cols-2 gap-px bg-border lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {items.map((item) => (
          <div key={item.label} className={cn('flex flex-col bg-card p-5 last:odd:col-span-2 lg:last:odd:col-span-1', item.active && 'bg-accent')}>
            <dt className="text-sm text-muted-foreground">{item.label}</dt>
            <dd className="m-0 mt-1 text-2xl font-semibold leading-tight tabular-nums">{item.value}</dd>
            {item.note && <dd className="m-0 mt-1 text-sm leading-5 text-muted-foreground">{item.note}</dd>}
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function SaveBar({ saving, onSave, note }: { saving: boolean; onSave: () => void; note?: string }) {
  return (
    <div className="sticky bottom-0 z-10 flex items-center justify-between gap-4 border-t bg-background py-4">
      <span className="text-sm leading-5 text-muted-foreground">{note ?? 'Changes show on delegates’ dashboards as soon as you save.'}</span>
      <Button onClick={onSave} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
    </div>
  );
}

/** Image preview with upload and optional paste-a-link support. */
export function ImageInput({ value, onChange, aspect = 'aspect-square', showUrl = true }: { value: string; onChange: (url: string) => void; aspect?: string; showUrl?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const upload = async (chosen?: File) => {
    if (!chosen) return;
    setUploading(true);
    try { onChange(await uploadImage(chosen)); toast.success('Image uploaded.'); } catch (error) { toast.error(errorMessage(error, 'Upload failed.')); } finally { setUploading(false); }
  };
  return (
    <div className="grid gap-2">
      <button type="button" onClick={() => file.current?.click()} className={cn('relative grid w-full place-items-center overflow-hidden rounded-md border bg-muted text-sm text-muted-foreground transition-colors hover:border-ring focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring', !value && 'border-dashed', aspect)}>
        {value ? <img src={value} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="grid justify-items-center gap-2"><ImagePlus aria-hidden="true" className="size-5" />{uploading ? 'Uploading…' : 'Upload image'}</span>}
        {value && <span className="absolute bottom-2 right-2 rounded-md bg-background px-2.5 py-1 text-[13px] font-medium leading-5 text-foreground shadow-sm">{uploading ? 'Uploading…' : 'Replace'}</span>}
      </button>
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
      {showUrl && <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder="…or paste an image link" aria-label="Image link" />}
    </div>
  );
}

/** Password field with a show/hide (eye) toggle. Extra props go to the <input>. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const name = visible ? 'Hide password' : 'Show password';
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-11', className)} />
      <Button variant="ghost" size="icon" type="button" onClick={() => setVisible((value) => !value)} className="absolute inset-y-0 right-1 my-auto size-8 text-muted-foreground" aria-label={name} aria-pressed={visible} title={name}>{visible ? <EyeOff /> : <Eye />}</Button>
    </div>
  );
}

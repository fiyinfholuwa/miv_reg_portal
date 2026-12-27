'use client';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/** Areas an admin can be limited to. `null` permissions mean full access. */
export type AdminPermission = 'people' | 'delete_people' | 'events' | 'partners' | 'follow_ups' | 'media' | 'check_in' | 'meals' | 'accommodation' | 'merch' | 'finance';
export type AdminPermissions = AdminPermission[] | null;

export const PERMISSIONS: { key: AdminPermission; label: string; description: string }[] = [
  { key: 'people', label: 'People', description: 'Registrants and teams' },
  { key: 'delete_people', label: 'Delete registrants', description: 'Permanently remove registrants (password required)' },
  { key: 'events', label: 'Events', description: 'Events and event content' },
  { key: 'partners', label: 'Partners', description: 'Event partners, sponsors and partner enquiries' },
  { key: 'follow_ups', label: 'Follow-ups', description: 'Email and push follow-ups to participants' },
  { key: 'media', label: 'Media', description: 'Broadcasts, testimonies, landing page, partner enquiries' },
  { key: 'check_in', label: 'Check-in', description: 'Welcome desk and daily attendance' },
  { key: 'meals', label: 'Meals', description: 'Meal points' },
  { key: 'accommodation', label: 'Accommodation', description: 'People who need a room' },
  { key: 'merch', label: 'Merch', description: 'Shop products and store handover' },
  { key: 'finance', label: 'Finance', description: 'Store orders, revenue and Paystack keys' },
];

/**
 * Access levels: named starting points for common roles. Picking one fills in
 * its areas; changing any box afterwards makes it a custom level.
 */
export const ACCESS_LEVELS: { key: string; label: string; description: string; permissions: AdminPermissions }[] = [
  { key: 'super_admin', label: 'Super admin', description: 'Everything, including admins and settings', permissions: null },
  { key: 'event_manager', label: 'Event manager', description: 'Runs events end to end, no money or deletions', permissions: ['people', 'events', 'partners', 'follow_ups', 'media', 'check_in', 'meals', 'accommodation'] },
  { key: 'desk_staff', label: 'Desk staff', description: 'Scans passes at check-in and meal points', permissions: ['check_in', 'meals'] },
  { key: 'media_team', label: 'Media & partnerships', description: 'Announcements, testimonies, partners, follow-ups', permissions: ['media', 'partners', 'follow_ups'] },
  { key: 'accommodation_team', label: 'Accommodation team', description: 'Sees who needs a room', permissions: ['accommodation'] },
  { key: 'finance_team', label: 'Finance & store', description: 'Orders, revenue and the shop', permissions: ['finance', 'merch'] },
];

const sameSet = (a: AdminPermission[], b: AdminPermission[]) => a.length === b.length && a.every((key) => b.includes(key));

/** The access level these permissions match, or null for a custom mix. */
export function accessLevelOf(permissions: AdminPermissions) {
  return ACCESS_LEVELS.find((level) => level.permissions === null ? permissions === null : permissions !== null && sameSet(level.permissions, permissions)) ?? null;
}

export const hasPermission = (permissions: AdminPermissions, needed: AdminPermission | AdminPermission[]) =>
  permissions === null || (Array.isArray(needed) ? needed : [needed]).some((key) => permissions.includes(key));

export function permissionSummary(permissions: AdminPermissions) {
  if (permissions === null) return 'Super admin, full access';
  const level = accessLevelOf(permissions);
  if (level) return level.label;
  return `Custom: ${PERMISSIONS.filter((item) => permissions.includes(item.key)).map((item) => item.label).join(', ') || 'No access'}`;
}

/** Access level presets, then one checkbox per area for fine-tuning. */
export function PermissionPicker({ value, onChange }: { value: AdminPermissions; onChange: (value: AdminPermissions) => void }) {
  const full = value === null;
  const current = accessLevelOf(value);
  const toggle = (key: AdminPermission) => {
    const selected = value ?? [];
    onChange(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]);
  };
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-semibold">Access level</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACCESS_LEVELS.map((level) => {
          const on = current?.key === level.key;
          return (
            <Button key={level.key} type="button" variant="outline" aria-pressed={on} onClick={() => onChange(level.permissions === null ? null : [...level.permissions])} className={cn('h-auto flex-col items-start gap-0.5 whitespace-normal p-3 text-left font-normal', on && 'border-primary ring-1 ring-primary')}>
              <strong className="font-medium block">{level.label}</strong>
              <span className="text-sm leading-5 text-muted-foreground">{level.description}</span>
            </Button>
          );
        })}
      </div>
      {!current && !full && <p className="text-sm font-semibold text-[#80560d]">Custom access level</p>}
      {!full && (
        <details className="mt-1 rounded-md border p-4" open={!current}>
          <summary className="cursor-pointer text-sm font-medium">Fine-tune areas</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PERMISSIONS.map((item) => (
              <label key={item.key} className="flex cursor-pointer items-start gap-3 rounded-md p-2 text-sm leading-5 hover:bg-accent">
                <Checkbox checked={value?.includes(item.key) ?? false} onCheckedChange={() => toggle(item.key)} className="mt-0.5" />
                <span className="min-w-0"><strong className="font-medium block">{item.label}</strong><span className="text-[13px] text-muted-foreground">{item.description}</span></span>
              </label>
            ))}
          </div>
        </details>
      )}
      {!full && (value?.length ?? 0) === 0 && <p className="text-sm text-destructive">Choose at least one area.</p>}
    </fieldset>
  );
}

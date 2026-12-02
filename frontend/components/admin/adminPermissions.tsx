'use client';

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
  if (permissions === null) return 'Super admin · full access';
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
            <button key={level.key} type="button" aria-pressed={on} onClick={() => onChange(level.permissions === null ? null : [...level.permissions])} className={`rounded-xl p-3 text-left text-sm ring-1 transition ${on ? 'bg-[#03284a] text-white ring-[#03284a]' : 'bg-white ring-ink/10 hover:ring-[#1469a9]/50'}`}>
              <strong className="block">{level.label}</strong>
              <span className={`text-xs ${on ? 'text-white/70' : 'text-ink/55'}`}>{level.description}</span>
            </button>
          );
        })}
      </div>
      {!current && !full && <p className="text-xs font-semibold text-[#9a6814]">Custom access level</p>}
      {!full && (
        <details className="mt-1 rounded-xl bg-white p-3 ring-1 ring-ink/10" open={!current}>
          <summary className="cursor-pointer text-xs font-bold uppercase tracking-[.08em] text-ink/55">Fine-tune areas</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PERMISSIONS.map((item) => (
              <label key={item.key} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ${value?.includes(item.key) ? 'bg-[#e7f1fa] ring-[#1469a9]/40' : 'bg-white ring-ink/10'}`}>
                <input type="checkbox" checked={value?.includes(item.key) ?? false} onChange={() => toggle(item.key)} className="mt-0.5 h-4 w-4" />
                <span className="min-w-0"><strong className="block">{item.label}</strong><span className="text-xs text-ink/55">{item.description}</span></span>
              </label>
            ))}
          </div>
        </details>
      )}
      {!full && (value?.length ?? 0) === 0 && <p className="text-xs text-coral">Choose at least one area.</p>}
    </fieldset>
  );
}

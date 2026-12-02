'use client';

import { useEffect, useRef } from 'react';
import { celebrate } from '../../lib/celebrate';

export type Milestone = { key: string; label: string; done: boolean; hint?: string };

/**
 * Onboarding milestones shown when registration completes: a progress bar
 * and a badge per step. A milestone that becomes done while this is on
 * screen (e.g. adding a photo to the attending card) gets its own small burst.
 */
export default function RegistrationMilestones({ milestones }: { milestones: Milestone[] }) {
  const seen = useRef<Record<string, boolean>>(Object.fromEntries(milestones.map((item) => [item.key, item.done])));
  const badges = useRef<Record<string, HTMLLIElement | null>>({});
  const done = milestones.filter((item) => item.done).length;
  const percent = Math.round((done / milestones.length) * 100);

  useEffect(() => {
    for (const item of milestones) {
      if (item.done && !seen.current[item.key]) {
        const box = badges.current[item.key]?.getBoundingClientRect();
        celebrate('small', box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined);
      }
      seen.current[item.key] = item.done;
    }
  }, [milestones]);

  return (
    <div className="rounded-2xl border border-[#e4e7ec] bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="m-0 text-sm font-bold text-[#0c0d10]">{percent === 100 ? 'All set! Every step complete' : 'Your onboarding'}</p>
        <span className="text-sm font-bold text-[#2f7d4f]">{percent}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eef0f3]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Onboarding progress">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#2f7d4f,#5fb37f)] transition-[width] duration-700 ease-out" style={{ width: `${percent}%` }} />
      </div>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3">
        {milestones.map((item, index) => (
          <li key={item.key} ref={(element) => { badges.current[item.key] = element; }} className={`miv-milestone flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${item.done ? 'bg-[#dff2e5] text-[#2f7d4f]' : 'bg-[#f4f5f7] text-[#4d5460]'}`} style={{ animationDelay: `${index * 90}ms` }}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] ${item.done ? 'bg-[#2f7d4f] text-white' : 'border-2 border-dashed border-[#c9ced6]'}`} aria-hidden="true">{item.done ? '✓' : ''}</span>
            <span className="min-w-0"><span className="block">{item.label}</span>{!item.done && item.hint && <span className="block font-medium text-[#6b7280]">{item.hint}</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

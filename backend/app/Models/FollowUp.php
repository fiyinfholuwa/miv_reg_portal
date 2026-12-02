<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A message to an event's participants by email and/or push. It goes out
 * now, at a set time, or relative to the event (before it starts / after it ends).
 */
#[Fillable(['event_id', 'title', 'body', 'audience', 'channels', 'trigger', 'offset_hours', 'send_at', 'status', 'sent_at', 'recipients', 'error', 'created_by'])]
class FollowUp extends Model
{
    public const AUDIENCES = ['all', 'checked_in', 'not_checked_in', 'onsite', 'online', 'accommodation', 'members', 'non_members'];

    public const CHANNELS = ['email', 'push'];

    public const TRIGGERS = ['now', 'scheduled', 'before_event', 'after_event'];

    protected function casts(): array
    {
        return ['channels' => 'array', 'send_at' => 'datetime', 'sent_at' => 'datetime'];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** When this follow-up is due; null while the event has no date to count from. */
    public function dueAt(): ?Carbon
    {
        return match ($this->trigger) {
            'before_event' => $this->event?->starts_at?->copy()->subHours($this->offset_hours),
            'after_event' => ($this->event?->ends_at ?? $this->event?->starts_at)?->copy()->addHours($this->offset_hours),
            default => $this->send_at,
        };
    }
}

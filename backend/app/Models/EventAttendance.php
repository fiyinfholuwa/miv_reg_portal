<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One delegate present at an event on one day (Lagos time). */
#[Fillable(['event_registration_id', 'attended_on', 'checked_in_at', 'checked_in_by'])]
class EventAttendance extends Model
{
    protected function casts(): array
    {
        return ['attended_on' => 'date', 'checked_in_at' => 'datetime'];
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'event_registration_id');
    }
}

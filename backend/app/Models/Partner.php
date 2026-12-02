<?php

namespace App\Models;

use Database\Factories\PartnerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A partner or sponsor shown on an event page (or on every event when event_id is null). */
#[Fillable(['event_id', 'partner_inquiry_id', 'name', 'tier', 'logo', 'website', 'description', 'contact_email', 'is_published', 'sort_order'])]
class Partner extends Model
{
    /** @use HasFactory<PartnerFactory> */
    use HasFactory;

    public const TIERS = ['Headline', 'Gold', 'Silver', 'Partner', 'Media partner', 'Supporter'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function inquiry(): BelongsTo
    {
        return $this->belongsTo(PartnerInquiry::class, 'partner_inquiry_id');
    }
}

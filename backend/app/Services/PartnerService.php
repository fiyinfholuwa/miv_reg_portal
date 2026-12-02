<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Partner;
use App\Models\PartnerInquiry;
use Illuminate\Database\Eloquent\Builder;

/**
 * Partners and sponsors per event. A partner without an event shows on every
 * event page. Partner enquiries can be turned into a partner.
 */
class PartnerService
{
    public function __construct(private readonly UploadUrlService $uploadUrlService) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function list(?string $eventSlug = null): array
    {
        return Partner::query()
            ->with('event:id,slug,short_name')
            ->when($eventSlug, fn (Builder $query, string $slug) => $query->whereHas('event', fn (Builder $event) => $event->where('slug', $slug)))
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->map(fn (Partner $partner): array => $this->adminPayload($partner))
            ->all();
    }

    /**
     * Published partners for one event's page, grouped in tier order.
     *
     * @return list<array{name: string, tier: string, logo: string|null, website: string|null, description: string|null}>
     */
    public function forEvent(Event $event): array
    {
        return Partner::query()
            ->where('is_published', true)
            ->where(fn (Builder $query) => $query->where('event_id', $event->id)->orWhereNull('event_id'))
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get()
            ->sortBy(fn (Partner $partner): int => array_search($partner->tier, Partner::TIERS, true) ?: 0)
            ->values()
            ->map(fn (Partner $partner): array => [
                'name' => $partner->name,
                'tier' => $partner->tier,
                'logo' => $this->uploadUrlService->imageUrl($partner->logo),
                'website' => $partner->website,
                'description' => $partner->description,
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $attributes  Validated PartnerRequest data.
     * @return array<string, mixed>
     */
    public function save(?Partner $partner, array $attributes): array
    {
        $values = [
            ...collect($attributes)->except('event')->all(),
            'event_id' => ($attributes['event'] ?? null) ? Event::where('slug', $attributes['event'])->value('id') : null,
        ];

        if ($partner) {
            $partner->update($values);
        } else {
            $partner = Partner::create($values);
            if ($partner->partner_inquiry_id) {
                PartnerInquiry::whereKey($partner->partner_inquiry_id)->where('status', '!=', 'closed')->update(['status' => 'closed']);
            }
        }

        return ['message' => "{$partner->name} saved.", 'partner' => $this->adminPayload($partner->fresh('event'))];
    }

    /**
     * @return array{message: string}
     */
    public function delete(Partner $partner): array
    {
        $partner->delete();

        return ['message' => "{$partner->name} removed."];
    }

    /**
     * @return array<string, mixed>
     */
    private function adminPayload(Partner $partner): array
    {
        return [
            'id' => $partner->id,
            'event' => $partner->event ? ['slug' => $partner->event->slug, 'short_name' => $partner->event->short_name] : null,
            'partner_inquiry_id' => $partner->partner_inquiry_id,
            'name' => $partner->name,
            'tier' => $partner->tier,
            'logo' => $partner->logo,
            'logo_url' => $this->uploadUrlService->imageUrl($partner->logo),
            'website' => $partner->website,
            'description' => $partner->description,
            'contact_email' => $partner->contact_email,
            'is_published' => $partner->is_published,
            'sort_order' => $partner->sort_order,
            'created_at' => $partner->created_at?->toIso8601String(),
        ];
    }
}

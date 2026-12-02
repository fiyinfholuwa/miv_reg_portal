<?php

namespace App\Services;

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

class EventService
{
    public function __construct(
        private readonly TeamService $teamService,
        private readonly UploadUrlService $uploadUrlService,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function publicEvents(): array
    {
        return Event::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (Event $event): array => $this->eventPayload($event))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function publicEvent(Event $event): array
    {
        return [...$this->eventPayload($event), 'partners' => app(PartnerService::class)->forEvent($event)];
    }

    /**
     * Events the user has registered for, soonest first, undated ones last.
     *
     * @return list<array<string, mixed>>
     */
    public function registrationsFor(User $user): array
    {
        return $user->eventRegistrations()
            ->with(['event', 'team.leader'])
            ->get()
            ->sortBy(fn (EventRegistration $registration): array => [
                $registration->event->starts_at === null ? 1 : 0,
                $registration->event->starts_at?->timestamp ?? 0,
                $registration->event->sort_order,
            ])
            ->values()
            ->map(fn (EventRegistration $registration): array => $this->registrationPayload($registration))
            ->all();
    }

    /**
     * Register the user for an event, or update their attendance if they already are.
     *
     * @param  array{attendance_mode?: string|null, attendance_days?: list<string>|null, needs_accommodation?: bool|null, accommodation_type?: string|null, is_miv_member?: bool|null}  $attributes
     * @return array{created: bool, registration: array<string, mixed>}
     */
    public function register(User $user, Event $event, array $attributes): array
    {
        $existing = EventRegistration::where('user_id', $user->id)->where('event_id', $event->id)->first();

        if (! $existing && ! $event->registration_open) {
            throw ValidationException::withMessages([
                'event' => ['Registration for this event is not open yet.'],
            ]);
        }

        if (! $user->hasCompletedRegistration()) {
            throw ValidationException::withMessages([
                'profile' => ['Complete your profile before registering for an event.'],
            ]);
        }

        $attendance = $this->validatedAttendance($event, $attributes);
        // Fields a client leaves out keep their current value (older forms don't send them).
        if (! array_key_exists('is_miv_member', $attributes)) {
            unset($attendance['is_miv_member']);
        }
        if ($attendance['needs_accommodation'] && ! array_key_exists('accommodation_type', $attributes)) {
            unset($attendance['accommodation_type']);
        }
        $registration = $existing ?? new EventRegistration([
            'user_id' => $user->id,
            'event_id' => $event->id,
            'ticket_code' => $this->ticketCodeFor($user, $event),
        ]);
        $registration->fill($attendance)->save();

        if (array_key_exists('is_miv_member', $attendance) && $registration->is_miv_member !== null) {
            $user->forceFill(['is_miv_member' => $registration->is_miv_member])->save();
        }

        if ($event->slug === EventCatalog::PRIMARY_SLUG) {
            $this->mirrorPrimaryEventOntoUser($user, $registration);
        }

        if ($existing === null) {
            app(NotificationService::class)->notify($user, 'event', "You're registered for {$event->short_name}", "Your ticket code is {$registration->ticket_code}. Your pass, programme and attending card are ready.", '/dashboard/events/'.$event->slug);
        }

        return [
            'created' => $existing === null,
            'registration' => $this->registrationPayload($registration->load('event')),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function eventPayload(Event $event): array
    {
        $eventImage = $this->uploadUrlService->imageUrl($event->image);
        $publicity = $event->publicity ?? [];
        $publicityAssets = array_values(array_map(
            fn (array $asset): array => [...$asset, 'image' => $this->uploadUrlService->imageUrl($asset['image'] ?? null)],
            is_array($publicity['assets'] ?? null) ? $publicity['assets'] : [],
        ));

        return [
            'id' => $event->id,
            'slug' => $event->slug,
            'title' => $event->title,
            'short_name' => $event->short_name,
            'summary' => $event->summary,
            'description' => $event->description,
            'date_label' => $event->date_label,
            'starts_at' => $event->starts_at?->toIso8601String(),
            'ends_at' => $event->ends_at?->toIso8601String(),
            'location' => $event->location,
            'image' => $eventImage,
            'attendance_options' => $event->attendance_options ?? [],
            'day_options' => $event->day_options ?? [],
            'offers_accommodation' => $event->offers_accommodation,
            'programme' => $event->programme ?? [],
            'stream_url' => $event->stream_url,
            'stream_title' => $event->stream_title,
            'stream_live' => $event->stream_live,
            'hotels' => array_map(
                fn (array $hotel): array => [...$hotel, 'image' => $this->uploadUrlService->imageUrl($hotel['image'] ?? null)],
                is_array($event->hotels) ? $event->hotels : [],
            ),
            'publicity' => [
                'caption' => $publicity['caption'] ?? "I'm attending {$event->title}".($event->date_label !== 'Date TBA' ? " · {$event->date_label}" : '').'. Join me! #MIV',
                'assets' => $publicityAssets ?: array_values(array_filter([
                    $eventImage ? ['title' => 'Event photo', 'image' => $eventImage] : null,
                    ['title' => 'MIV logo', 'image' => '/images/miv-logo.png'],
                ])),
            ],
            'is_featured' => $event->is_featured,
            'registration_open' => $event->registration_open,
            'sort_order' => $event->sort_order,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function registrationPayload(EventRegistration $registration): array
    {
        return [
            'id' => $registration->id,
            'ticket_code' => $registration->ticket_code,
            'attendance_mode' => $registration->attendance_mode,
            'attendance_days' => $registration->attendance_days ?? [],
            'needs_accommodation' => $registration->needs_accommodation,
            'accommodation_type' => $registration->accommodation_type,
            'is_miv_member' => $registration->is_miv_member,
            'registered_at' => $registration->created_at?->toIso8601String(),
            'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
            'team' => $this->teamService->delegatePayload($registration->team),
            'event' => $this->eventPayload($registration->event),
        ];
    }

    /**
     * Only accept attendance choices this event actually offers.
     *
     * @param  array<string, mixed>  $attributes
     * @return array{attendance_mode: string|null, attendance_days: list<string>|null, needs_accommodation: bool, accommodation_type: string|null, is_miv_member: bool|null}
     */
    private function validatedAttendance(Event $event, array $attributes): array
    {
        $modes = $event->attendance_options ?? [];
        $days = $event->day_options ?? [];
        $mode = Arr::get($attributes, 'attendance_mode');
        $chosenDays = array_values(array_unique(Arr::get($attributes, 'attendance_days') ?? []));

        $errors = [];

        if ($modes !== [] && ! in_array($mode, $modes, true)) {
            $errors['attendance_mode'] = ['Choose how you will attend: '.implode(' or ', $modes).'.'];
        }

        if ($days !== [] && ($chosenDays === [] || array_diff($chosenDays, $days) !== [])) {
            $errors['attendance_days'] = ['Choose at least one of the event days.'];
        }

        $needsAccommodation = $event->offers_accommodation && (bool) Arr::get($attributes, 'needs_accommodation', false);
        // Older clients do not send a type; it stays unknown (null) for them.
        $accommodationType = Arr::get($attributes, 'accommodation_type');

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $isMember = Arr::get($attributes, 'is_miv_member');

        return [
            'attendance_mode' => $modes === [] ? null : $mode,
            'attendance_days' => $days === [] ? null : $chosenDays,
            'needs_accommodation' => $needsAccommodation,
            'accommodation_type' => $needsAccommodation ? $accommodationType : null,
            'is_miv_member' => $isMember === null ? null : (bool) $isMember,
        ];
    }

    private function ticketCodeFor(User $user, Event $event): string
    {
        // IMLC keeps the delegate's existing Jan Conf ticket so passes already issued stay valid.
        if ($event->slug === EventCatalog::PRIMARY_SLUG && $user->ticket_code && ! EventRegistration::where('ticket_code', $user->ticket_code)->exists()) {
            return $user->ticket_code;
        }

        $prefix = strtoupper(preg_replace('/[^a-z0-9]/i', '', $event->slug));

        do {
            $code = 'MIV-'.$prefix.'-'.random_int(10000, 99999);
        } while (EventRegistration::where('ticket_code', $code)->exists() || User::where('ticket_code', $code)->exists());

        return $code;
    }

    /**
     * The admin dashboard still reads IMLC attendance from the user row.
     */
    private function mirrorPrimaryEventOntoUser(User $user, EventRegistration $registration): void
    {
        $user->forceFill([
            'attendance_mode' => $registration->attendance_mode,
            'attendance_days' => $registration->attendance_days,
            'needs_accommodation' => $registration->needs_accommodation,
            'ticket_code' => $registration->ticket_code,
        ])->save();
    }
}

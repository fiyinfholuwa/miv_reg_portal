<?php

namespace App\Services;

use App\Mail\FollowUpMail;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\FollowUp;
use App\Models\User;
use App\Notifications\AccountNotification;
use App\Services\Push\PushService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Follow-up messages to an event's participants. Each one targets an
 * audience (everyone, checked in, needs accommodation, members...) and goes
 * by email, push or both, plus the in-app bell. It is sent now, at a set
 * time, or relative to the event (e.g. a day before it starts). Due ones are
 * sent automatically after API requests, like scheduled broadcasts.
 */
class FollowUpService
{
    /** Templates for "Set up automatic follow-ups" on an event. */
    private const AUTOMATIC = [
        [
            'trigger' => 'before_event',
            'offset_hours' => 24,
            'title' => 'See you tomorrow at {event}',
            'body' => "Hi {name},\n\n{event} starts tomorrow. Your ticket code is {ticket}: have the QR code on your dashboard ready at the welcome desk.\n\nWe look forward to seeing you.",
        ],
        [
            'trigger' => 'after_event',
            'offset_hours' => 6,
            'title' => 'Thank you for attending {event}',
            'body' => "Hi {name},\n\nThank you for being part of {event}. We would love to hear what God did: share a testimony or feedback from your dashboard.",
        ],
    ];

    public function __construct(
        private readonly EmailService $emailService,
        private readonly PushService $pushService,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function list(?string $eventSlug = null): array
    {
        return FollowUp::query()
            ->with('event:id,slug,short_name,starts_at,ends_at')
            ->when($eventSlug, fn (Builder $query, string $slug) => $query->whereHas('event', fn (Builder $event) => $event->where('slug', $slug)))
            ->latest()
            ->limit(500)
            ->get()
            ->map(fn (FollowUp $followUp): array => $this->payload($followUp))
            ->all();
    }

    /**
     * How many people an audience reaches, for the compose form.
     */
    public function audienceCount(Event $event, string $audience): int
    {
        return $this->recipients($event, $audience)->count();
    }

    /**
     * @param  array<string, mixed>  $attributes  Validated FollowUpRequest data.
     * @return array<string, mixed>
     */
    public function create(User $admin, array $attributes): array
    {
        $followUp = FollowUp::create([...$this->attributes($attributes), 'status' => 'scheduled', 'created_by' => $admin->id]);

        if ($followUp->trigger === 'now') {
            $this->send($followUp);
        }

        $followUp->refresh();

        return [
            'message' => $followUp->status === 'sent' ? "Sent to {$followUp->recipients} ".($followUp->recipients === 1 ? 'person.' : 'people.') : 'Follow-up scheduled.',
            'follow_up' => $this->payload($followUp->load('event')),
        ];
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    public function update(FollowUp $followUp, array $attributes): array
    {
        if ($followUp->status !== 'scheduled') {
            abort(422, 'Only scheduled follow-ups can be edited.');
        }

        $followUp->update($this->attributes($attributes));
        if ($followUp->trigger === 'now') {
            $this->send($followUp);
        }

        return ['message' => 'Follow-up saved.', 'follow_up' => $this->payload($followUp->fresh('event'))];
    }

    /**
     * Add the standard day-before reminder and after-event thank-you to an
     * event, unless it already has them.
     *
     * @return array{message: string, created: int}
     */
    public function setUpAutomatic(User $admin, Event $event): array
    {
        $created = 0;
        foreach (self::AUTOMATIC as $template) {
            $exists = FollowUp::where('event_id', $event->id)->where('trigger', $template['trigger'])->exists();
            if ($exists) {
                continue;
            }

            FollowUp::create([
                ...$template,
                'event_id' => $event->id,
                'audience' => $template['trigger'] === 'after_event' ? 'checked_in' : 'all',
                'channels' => ['email', 'push'],
                'status' => 'scheduled',
                'created_by' => $admin->id,
            ]);
            $created++;
        }

        return ['message' => $created === 0 ? "{$event->short_name} already has automatic follow-ups." : "Added {$created} automatic follow-up(s) for {$event->short_name}.", 'created' => $created];
    }

    /**
     * Send one follow-up, once: the status is claimed atomically so two
     * requests can never both send it.
     */
    public function send(FollowUp $followUp): void
    {
        $claimed = FollowUp::query()->whereKey($followUp->id)->where('status', 'scheduled')->update(['status' => 'sending']);
        if ($claimed === 0) {
            return;
        }

        $followUp->loadMissing('event');
        $channels = $followUp->channels ?? [];
        $link = '/dashboard/events/'.$followUp->event->slug;
        $sent = 0;
        $pushUserIds = [];

        try {
            $this->recipients($followUp->event, $followUp->audience)
                ->with('user')
                ->chunkById(200, function ($registrations) use ($followUp, $channels, $link, &$sent, &$pushUserIds): void {
                    foreach ($registrations as $registration) {
                        $user = $registration->user;
                        $title = $this->fill($followUp->title, $followUp->event, $registration);
                        $body = $this->fill($followUp->body, $followUp->event, $registration);

                        $user->notify(new AccountNotification('event', $title, $body, $link));
                        if (in_array('email', $channels, true) && $user->email) {
                            $this->emailService->sendMailable(new FollowUpMail($title, $body, $followUp->event->title), $user->email, 'follow-up-'.$followUp->id.'-'.$user->id, rateLimited: false);
                        }
                        if (in_array('push', $channels, true)) {
                            $pushUserIds[] = $user->id;
                        }
                        $sent++;
                    }
                });

            if ($pushUserIds !== []) {
                // Push text is shared, so placeholders become neutral words.
                $this->pushService->toUsers($pushUserIds, $this->fill($followUp->title, $followUp->event), $this->fill($followUp->body, $followUp->event), $link, 'follow-up-'.$followUp->id);
            }

            $followUp->update(['status' => 'sent', 'sent_at' => now(), 'recipients' => $sent, 'error' => null]);
        } catch (Throwable $exception) {
            $followUp->update(['status' => 'failed', 'recipients' => $sent, 'error' => mb_substr($exception->getMessage(), 0, 1000)]);
            Log::error('Follow-up failed', ['follow_up_id' => $followUp->id, 'error' => $exception->getMessage()]);
        }
    }

    /**
     * Send every scheduled follow-up whose time has come. Relative ones count
     * from the event's dates; an event without dates never triggers them.
     */
    public function sendDue(): int
    {
        $due = FollowUp::query()->where('status', 'scheduled')->where('trigger', '!=', 'now')->with('event')->get()
            ->filter(fn (FollowUp $followUp): bool => $followUp->dueAt()?->isPast() ?? false);

        $due->each(fn (FollowUp $followUp) => $this->send($followUp));

        return $due->count();
    }

    /**
     * Retry a failed follow-up.
     *
     * @return array<string, mixed>
     */
    public function retry(FollowUp $followUp): array
    {
        if ($followUp->status !== 'failed') {
            abort(422, 'Only failed follow-ups can be retried.');
        }

        $followUp->update(['status' => 'scheduled', 'trigger' => 'now']);
        $this->send($followUp);

        return ['message' => $followUp->fresh()->status === 'sent' ? 'Follow-up sent.' : 'Sending failed again.', 'follow_up' => $this->payload($followUp->fresh('event'))];
    }

    /**
     * Verified, non-admin registrants of the event who match the audience.
     *
     * @return Builder<EventRegistration>
     */
    private function recipients(Event $event, string $audience): Builder
    {
        return EventRegistration::query()
            ->where('event_id', $event->id)
            ->whereHas('user', fn (Builder $user) => $user->where('is_admin', false)->whereNotNull('email_verified_at')->where('approval_status', '!=', 'rejected'))
            ->when($audience === 'checked_in', fn (Builder $query) => $query->whereNotNull('checked_in_at'))
            ->when($audience === 'not_checked_in', fn (Builder $query) => $query->whereNull('checked_in_at'))
            ->when($audience === 'online', fn (Builder $query) => $query->where('attendance_mode', 'like', '%online%'))
            ->when($audience === 'onsite', fn (Builder $query) => $query->where(fn (Builder $mode) => $mode->whereNull('attendance_mode')->orWhere('attendance_mode', 'not like', '%online%')))
            ->when($audience === 'accommodation', fn (Builder $query) => $query->where('needs_accommodation', true))
            ->when($audience === 'members', fn (Builder $query) => $query->where('is_miv_member', true))
            ->when($audience === 'non_members', fn (Builder $query) => $query->where(fn (Builder $member) => $member->whereNull('is_miv_member')->orWhere('is_miv_member', false)));
    }

    /**
     * Personalise {name}, {ticket} and {event}. Without a registration
     * (shared push text) they become neutral words.
     */
    private function fill(string $text, Event $event, ?EventRegistration $registration = null): string
    {
        return strtr($text, [
            '{name}' => $registration ? (strtok((string) $registration->user?->name, ' ') ?: 'friend') : 'friend',
            '{ticket}' => $registration?->ticket_code ?? 'on your dashboard',
            '{event}' => $event->title,
        ]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    private function attributes(array $attributes): array
    {
        return [
            'event_id' => Event::where('slug', $attributes['event'])->value('id'),
            'title' => trim($attributes['title']),
            'body' => trim($attributes['body']),
            'audience' => $attributes['audience'],
            'channels' => array_values(array_unique($attributes['channels'])),
            'trigger' => $attributes['trigger'],
            'offset_hours' => $attributes['offset_hours'] ?? 0,
            'send_at' => $attributes['trigger'] === 'scheduled' ? $attributes['send_at'] : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(FollowUp $followUp): array
    {
        return [
            'id' => $followUp->id,
            'event' => ['slug' => $followUp->event?->slug, 'short_name' => $followUp->event?->short_name],
            'title' => $followUp->title,
            'body' => $followUp->body,
            'audience' => $followUp->audience,
            'channels' => $followUp->channels ?? [],
            'trigger' => $followUp->trigger,
            'offset_hours' => $followUp->offset_hours,
            'send_at' => $followUp->send_at?->toIso8601String(),
            'due_at' => $followUp->dueAt()?->toIso8601String(),
            'status' => $followUp->status,
            'sent_at' => $followUp->sent_at?->toIso8601String(),
            'recipients' => $followUp->recipients,
            'error' => $followUp->error,
            'created_at' => $followUp->created_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Services;

use App\Models\Event;
use App\Models\EventAttendance;
use App\Models\EventRegistration;
use App\Models\MealRedemption;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Venue desk operations. Staff scan (or type) a delegate's ticket QR code to
 * check them in and to serve meals. Check-in is daily attendance: a delegate
 * is checked in once per day (Lagos time), and each meal is served once per
 * person per day.
 */
class CheckInService
{
    private const TIMEZONE = 'Africa/Lagos';

    /**
     * @return array<string, mixed>
     */
    public function lookup(string $code, ?string $eventSlug = null): array
    {
        $registration = EventRegistration::query()
            ->where('ticket_code', Str::upper(trim($code)))
            ->when($eventSlug, fn ($query) => $query->whereHas('event', fn ($event) => $event->where('slug', $eventSlug)))
            ->with(['user', 'event:id,slug,short_name,title', 'team:id,name'])
            ->first();

        if (! $registration) {
            throw ValidationException::withMessages(['code' => [$eventSlug ? 'No ticket with that code for this event.' : 'No ticket with that code.']]);
        }

        return ['registration' => $this->payload($registration)];
    }

    /**
     * Record today's attendance. The first ever check-in also stays on the
     * registration as the arrival time.
     *
     * @return array<string, mixed>
     */
    public function checkIn(User $staff, EventRegistration $registration): array
    {
        $today = now(self::TIMEZONE)->toDateString();
        $already = $registration->attendances()->whereDate('attended_on', $today)->first();

        if ($already) {
            throw ValidationException::withMessages(['registration' => ["{$registration->user?->name} was already checked in today at {$already->checked_in_at->timezone(self::TIMEZONE)->format('g:i A')}."]]);
        }

        $registration->attendances()->create(['attended_on' => $today, 'checked_in_at' => now(), 'checked_in_by' => $staff->id]);
        if (! $registration->checked_in_at) {
            $registration->update(['checked_in_at' => now(), 'checked_in_by' => $staff->id]);
        }

        $days = $registration->attendances()->count();

        return ['message' => "{$registration->user?->name} checked in".($days > 1 ? " (day {$days})." : '.'), 'registration' => $this->payload($registration->fresh(['user', 'event', 'team']))];
    }

    /**
     * Undo today's check-in only; earlier days stay recorded.
     *
     * @return array<string, mixed>
     */
    public function undoCheckIn(EventRegistration $registration): array
    {
        $registration->attendances()->whereDate('attended_on', now(self::TIMEZONE)->toDateString())->delete();

        $first = $registration->attendances()->orderBy('checked_in_at')->first();
        $registration->update(['checked_in_at' => $first?->checked_in_at, 'checked_in_by' => $first?->checked_in_by]);

        return ['message' => 'Check-in for today undone.', 'registration' => $this->payload($registration->fresh(['user', 'event', 'team']))];
    }

    /**
     * @return array<string, mixed>
     */
    public function serveMeal(User $staff, EventRegistration $registration, string $meal): array
    {
        $today = now(self::TIMEZONE)->toDateString();
        $already = MealRedemption::where('event_registration_id', $registration->id)->where('meal', $meal)->whereDate('served_on', $today)->first();

        if ($already) {
            throw ValidationException::withMessages(['meal' => ["{$meal} was already served to {$registration->user?->name} today at {$already->created_at->timezone(self::TIMEZONE)->format('g:i A')}."]]);
        }

        MealRedemption::create(['event_registration_id' => $registration->id, 'meal' => $meal, 'served_on' => $today, 'served_by' => $staff->id]);

        return ['message' => "{$meal} served to {$registration->user?->name}.", 'registration' => $this->payload($registration->fresh(['user', 'event', 'team']))];
    }

    /**
     * Desk totals for one event, plus the latest scans.
     *
     * @return array<string, mixed>
     */
    public function stats(Event $event): array
    {
        $today = now(self::TIMEZONE)->toDateString();
        $registrations = EventRegistration::where('event_id', $event->id);
        $meals = MealRedemption::query()->whereHas('registration', fn ($query) => $query->where('event_id', $event->id))->whereDate('served_on', $today);

        $attendanceToday = $this->attendances($event)->whereDate('attended_on', $today);

        $recentCheckIns = (clone $attendanceToday)->with('registration.user:id,name')->latest('checked_in_at')->limit(15)->get()
            ->map(fn (EventAttendance $attendance): array => ['type' => 'Check-in', 'name' => $attendance->registration?->user?->name, 'ticket_code' => $attendance->registration?->ticket_code, 'at' => $attendance->checked_in_at?->toIso8601String()]);
        $recentMeals = (clone $meals)->with('registration.user:id,name')->latest()->limit(15)->get()
            ->map(fn (MealRedemption $redemption): array => ['type' => $redemption->meal, 'name' => $redemption->registration?->user?->name, 'ticket_code' => $redemption->registration?->ticket_code, 'at' => $redemption->created_at?->toIso8601String()]);

        return [
            'date' => $today,
            'registered' => (clone $registrations)->count(),
            'checked_in' => (clone $registrations)->whereNotNull('checked_in_at')->count(),
            'checked_in_today' => (clone $attendanceToday)->count(),
            'meals_today' => collect(MealRedemption::MEALS)->mapWithKeys(fn (string $meal): array => [$meal => (clone $meals)->where('meal', $meal)->count()])->all(),
            'recent' => $recentCheckIns->concat($recentMeals)->sortByDesc('at')->take(20)->values()->all(),
        ];
    }

    /**
     * Daily attendance for an event: a count per day, and who was present on
     * the chosen day (today by default).
     *
     * @return array{date: string, days: list<array{date: string, present: int}>, registered: int, present: list<array<string, mixed>>}
     */
    public function attendance(Event $event, ?string $date = null): array
    {
        $date = $date ?: now(self::TIMEZONE)->toDateString();

        $days = $this->attendances($event)
            ->selectRaw('attended_on, count(*) as present')
            ->groupBy('attended_on')
            ->orderBy('attended_on')
            ->get()
            ->map(fn (EventAttendance $day): array => ['date' => $day->attended_on->toDateString(), 'present' => (int) $day->getAttribute('present')])
            ->all();

        $present = $this->attendances($event)
            ->whereDate('attended_on', $date)
            ->with('registration.user:id,name,email,phone,church', 'registration.team:id,name')
            ->orderBy('checked_in_at')
            ->get()
            ->map(fn (EventAttendance $attendance): array => [
                'registration_id' => $attendance->event_registration_id,
                'name' => $attendance->registration?->user?->name,
                'email' => $attendance->registration?->user?->email,
                'phone' => $attendance->registration?->user?->phone,
                'church' => $attendance->registration?->user?->church,
                'team' => $attendance->registration?->team?->name,
                'ticket_code' => $attendance->registration?->ticket_code,
                'checked_in_at' => $attendance->checked_in_at?->toIso8601String(),
            ])
            ->all();

        return ['date' => $date, 'days' => $days, 'registered' => EventRegistration::where('event_id', $event->id)->count(), 'present' => $present];
    }

    /**
     * @return Builder<EventAttendance>
     */
    private function attendances(Event $event): Builder
    {
        return EventAttendance::query()->whereHas('registration', fn ($query) => $query->where('event_id', $event->id));
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(EventRegistration $registration): array
    {
        $today = now(self::TIMEZONE)->toDateString();
        $attendedOn = $registration->attendances()->orderBy('attended_on')->get();
        $servedToday = $registration->meals()->whereDate('served_on', $today)->get()->mapWithKeys(fn (MealRedemption $redemption): array => [$redemption->meal => $redemption->created_at?->toIso8601String()]);

        return [
            'id' => $registration->id,
            'ticket_code' => $registration->ticket_code,
            'name' => $registration->user?->name,
            'email' => $registration->user?->email,
            'phone' => $registration->user?->phone,
            'role' => $registration->user?->role,
            'church' => $registration->user?->church,
            'approval_status' => $registration->user?->approval_status,
            'event' => ['slug' => $registration->event?->slug, 'short_name' => $registration->event?->short_name],
            'attendance_mode' => $registration->attendance_mode,
            'attendance_days' => $registration->attendance_days ?? [],
            'needs_accommodation' => $registration->needs_accommodation,
            'accommodation_type' => $registration->accommodation_type,
            'is_miv_member' => $registration->is_miv_member,
            'team' => $registration->team?->name,
            'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
            'checked_in_today_at' => $attendedOn->first(fn (EventAttendance $attendance): bool => $attendance->attended_on->toDateString() === $today)?->checked_in_at?->toIso8601String(),
            'days_attended' => $attendedOn->map(fn (EventAttendance $attendance): string => $attendance->attended_on->toDateString())->values()->all(),
            'meals_today' => collect(MealRedemption::MEALS)->mapWithKeys(fn (string $meal): array => [$meal => $servedToday[$meal] ?? null])->all(),
        ];
    }
}

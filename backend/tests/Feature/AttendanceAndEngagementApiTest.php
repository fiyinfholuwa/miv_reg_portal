<?php

namespace Tests\Feature;

use App\Mail\FollowUpMail;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\FollowUp;
use App\Models\Partner;
use App\Models\PartnerInquiry;
use App\Models\User;
use App\Services\FollowUpService;
use App\Services\Push\PushSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AttendanceAndEngagementApiTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private string $token;

    /** @var list<array{endpoints: list<string>, payload: array<string, string>}> */
    public array $pushed = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['is_admin' => true, 'password' => Hash::make('AdminPass123')]);
        $this->token = $this->admin->createToken('admin', ['admin'])->plainTextToken;

        $test = $this;
        $this->app->instance(PushSender::class, new class($test) implements PushSender
        {
            public function __construct(private AttendanceAndEngagementApiTest $test) {}

            public function send(Collection $subscriptions, array $payload): array
            {
                $this->test->pushed[] = ['endpoints' => $subscriptions->pluck('endpoint')->all(), 'payload' => $payload];

                return [];
            }
        });
    }

    private function limitedAdminToken(array $permissions): string
    {
        $admin = User::factory()->create(['is_admin' => true, 'admin_permissions' => $permissions]);

        return $admin->createToken('admin', ['admin'])->plainTextToken;
    }

    private function register(Event $event, array $user = [], array $registration = []): EventRegistration
    {
        return EventRegistration::create([
            'user_id' => User::factory()->create($user)->id,
            'event_id' => $event->id,
            'ticket_code' => 'MIV-T-'.fake()->unique()->numberBetween(10000, 99999),
            'attendance_mode' => 'Onsite',
            ...$registration,
        ]);
    }

    public function test_check_in_is_recorded_once_per_day_and_reported_as_daily_attendance(): void
    {
        $event = Event::factory()->create();
        $registration = $this->register($event, ['name' => 'Tobi Ade']);
        $this->travelTo('2027-01-10 09:00:00');

        $this->withToken($this->token)->postJson("/api/admin/check-in/{$registration->id}")->assertOk()->assertJsonPath('registration.days_attended', ['2027-01-10']);
        $this->withToken($this->token)->postJson("/api/admin/check-in/{$registration->id}")->assertUnprocessable()->assertJsonValidationErrors('registration');

        $this->travelTo('2027-01-11 08:30:00');
        $this->withToken($this->token)->postJson("/api/admin/check-in/{$registration->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Tobi Ade checked in (day 2).')
            ->assertJsonPath('registration.days_attended', ['2027-01-10', '2027-01-11']);

        $this->withToken($this->token)->getJson("/api/admin/check-in/events/{$event->slug}")->assertJsonPath('checked_in_today', 1)->assertJsonPath('checked_in', 1);
        $this->withToken($this->token)->getJson("/api/admin/check-in/events/{$event->slug}/attendance?date=2027-01-10")
            ->assertOk()
            ->assertJsonPath('days', [['date' => '2027-01-10', 'present' => 1], ['date' => '2027-01-11', 'present' => 1]])
            ->assertJsonPath('present.0.name', 'Tobi Ade');

        // Undo only removes today's attendance; the first arrival stays.
        $this->withToken($this->token)->deleteJson("/api/admin/check-in/{$registration->id}")->assertOk()->assertJsonPath('registration.days_attended', ['2027-01-10']);
        $this->assertNotNull($registration->fresh()->checked_in_at);
    }

    public function test_deleting_registrants_needs_the_permission_and_the_admins_password(): void
    {
        $event = Event::factory()->create();
        $registration = $this->register($event);
        $person = $registration->user;

        $this->withToken($this->limitedAdminToken(['people']))->postJson('/api/admin/registrants/delete', ['ids' => [$person->id], 'password' => 'whatever'])->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->withToken($this->token)->postJson('/api/admin/registrants/delete', ['ids' => [$person->id], 'password' => 'wrong-password'])
            ->assertUnprocessable()->assertJsonValidationErrors(['password' => 'That password is not correct.']);
        $this->assertModelExists($person);

        $this->withToken($this->token)->postJson('/api/admin/registrants/delete', ['ids' => [$person->id, $this->admin->id], 'password' => 'AdminPass123'])
            ->assertOk()->assertJsonPath('deleted', 1);

        $this->assertModelMissing($person);
        $this->assertModelMissing($registration);
        $this->assertModelExists($this->admin);
    }

    public function test_partners_are_managed_per_event_and_published_ones_show_on_the_event(): void
    {
        $event = Event::factory()->create();
        $other = Event::factory()->create();
        $inquiry = PartnerInquiry::create(['name' => 'Ade', 'email' => 'ade@example.com', 'message' => 'Sponsor: we want to help', 'status' => 'new']);

        $this->withToken($this->limitedAdminToken(['check_in']))->getJson('/api/admin/partners')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->withToken($this->token)->postJson('/api/admin/partners', ['name' => 'Bad Tier', 'tier' => 'Diamond'])->assertUnprocessable()->assertJsonValidationErrors('tier');

        $this->withToken($this->token)->postJson('/api/admin/partners', ['event' => $event->slug, 'name' => 'Grace Bank', 'tier' => 'Gold', 'partner_inquiry_id' => $inquiry->id])
            ->assertCreated()->assertJsonPath('partner.event.slug', $event->slug);
        $this->assertSame('closed', $inquiry->fresh()->status);
        Partner::factory()->create(['name' => 'Everywhere Media', 'tier' => 'Headline']);
        Partner::factory()->create(['event_id' => $event->id, 'name' => 'Hidden Ltd', 'is_published' => false]);
        Partner::factory()->create(['event_id' => $other->id, 'name' => 'Other Event Co']);

        $this->getJson("/api/events/{$event->slug}")
            ->assertOk()
            ->assertJsonPath('event.partners.*.name', ['Everywhere Media', 'Grace Bank']);
    }

    public function test_follow_up_sent_now_reaches_only_the_chosen_audience_by_email_push_and_bell(): void
    {
        Mail::fake();
        $event = Event::factory()->create(['title' => 'Harvest Summit']);
        $arrived = $this->register($event, ['name' => 'Ada Obi', 'email' => 'ada@example.com'], ['checked_in_at' => now()]);
        $arrived->user->pushSubscriptions()->create(['endpoint' => 'https://push.example/ada', 'public_key' => 'k', 'auth_token' => 'a']);
        $this->register($event, ['email' => 'absent@example.com']);

        $this->withToken($this->token)->getJson("/api/admin/follow-ups/audience?event={$event->slug}&audience=checked_in")->assertJsonPath('count', 1);
        $this->withToken($this->token)->postJson('/api/admin/follow-ups', ['event' => $event->slug, 'title' => 'Thanks', 'body' => 'x', 'audience' => 'all', 'channels' => [], 'trigger' => 'now'])
            ->assertUnprocessable()->assertJsonValidationErrors(['channels' => 'Choose email, push or both.']);

        $this->withToken($this->token)->postJson('/api/admin/follow-ups', [
            'event' => $event->slug,
            'title' => 'Thank you, {name}',
            'body' => 'Thanks for coming to {event}.',
            'audience' => 'checked_in',
            'channels' => ['email', 'push'],
            'trigger' => 'now',
        ])->assertCreated()->assertJsonPath('follow_up.status', 'sent')->assertJsonPath('follow_up.recipients', 1);

        Mail::assertSent(FollowUpMail::class, 1);
        Mail::assertSent(FollowUpMail::class, fn (FollowUpMail $mail): bool => $mail->hasTo('ada@example.com') && $mail->title === 'Thank you, Ada' && $mail->body === 'Thanks for coming to Harvest Summit.');
        $this->assertSame(['https://push.example/ada'], $this->pushed[0]['endpoints']);
        $this->assertSame('Thank you, friend', $this->pushed[0]['payload']['title']);
        $this->assertSame('Thank you, Ada', $arrived->user->notifications()->first()->data['title']);
    }

    public function test_automatic_follow_ups_go_out_once_when_due_relative_to_the_event(): void
    {
        Mail::fake();
        $event = Event::factory()->create(['starts_at' => '2027-01-10 09:00:00', 'ends_at' => '2027-01-12 18:00:00']);
        $this->register($event);

        $this->withToken($this->token)->postJson("/api/admin/events/{$event->slug}/follow-ups/automatic")->assertOk()->assertJsonPath('created', 2);
        $this->withToken($this->token)->postJson("/api/admin/events/{$event->slug}/follow-ups/automatic")->assertJsonPath('created', 0);
        $followUps = app(FollowUpService::class);

        $this->travelTo('2027-01-09 08:00:00');
        $this->assertSame(0, $followUps->sendDue());

        $this->travelTo('2027-01-09 09:30:00');
        $this->assertSame(1, $followUps->sendDue());
        $this->assertSame('sent', FollowUp::where('trigger', 'before_event')->value('status'));
        $this->assertSame(0, $followUps->sendDue());
        Mail::assertSent(FollowUpMail::class, 1);
    }

    public function test_registration_records_membership_and_accommodation_type(): void
    {
        $event = Event::factory()->create(['offers_accommodation' => true, 'attendance_options' => ['Onsite']]);
        $user = User::factory()->create(['registration_completed_at' => now()]);
        $token = $user->createToken('web')->plainTextToken;

        $this->withToken($token)->postJson("/api/auth/events/{$event->slug}/register", ['attendance_mode' => 'Onsite', 'needs_accommodation' => true, 'accommodation_type' => 'luxury'])
            ->assertUnprocessable()->assertJsonValidationErrors('accommodation_type');

        $this->withToken($token)->postJson("/api/auth/events/{$event->slug}/register", ['attendance_mode' => 'Onsite', 'needs_accommodation' => true, 'accommodation_type' => 'paid', 'is_miv_member' => true])
            ->assertCreated()
            ->assertJsonPath('registration.accommodation_type', 'paid')
            ->assertJsonPath('registration.is_miv_member', true);
        $this->assertTrue($user->fresh()->is_miv_member);

        // Editing attendance later without the new fields keeps them.
        $this->withToken($token)->postJson("/api/auth/events/{$event->slug}/register", ['attendance_mode' => 'Onsite', 'needs_accommodation' => true])
            ->assertOk()
            ->assertJsonPath('registration.accommodation_type', 'paid')
            ->assertJsonPath('registration.is_miv_member', true);
    }

    public function test_browser_push_failures_are_accepted_for_diagnosis(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/auth/push-subscriptions/errors', ['stage' => 'subscribe'])->assertUnauthorized();
        $this->actingAs($user)->postJson('/api/auth/push-subscriptions/errors', ['stage' => 'subscribe', 'name' => 'AbortError', 'message' => 'Registration failed - push service error'])->assertOk();
    }
}

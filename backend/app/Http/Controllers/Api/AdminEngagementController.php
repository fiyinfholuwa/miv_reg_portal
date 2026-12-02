<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\FollowUpRequest;
use App\Http\Requests\PartnerRequest;
use App\Models\Event;
use App\Models\FollowUp;
use App\Models\Partner;
use App\Services\AdminService;
use App\Services\FollowUpService;
use App\Services\PartnerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Admin partners (sponsors per event) and follow-ups to participants.
 */
class AdminEngagementController extends Controller
{
    public function __construct(
        private readonly AdminService $adminService,
        private readonly PartnerService $partnerService,
        private readonly FollowUpService $followUpService,
    ) {}

    public function partners(Request $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'partners');

        return response()->json(['partners' => $this->partnerService->list($request->string('event')->toString() ?: null), 'tiers' => Partner::TIERS]);
    }

    public function createPartner(PartnerRequest $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'partners');

        return response()->json($this->partnerService->save(null, $request->validated()), 201);
    }

    public function updatePartner(PartnerRequest $request, Partner $partner): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'partners');

        return response()->json($this->partnerService->save($partner, $request->validated()));
    }

    public function deletePartner(Request $request, Partner $partner): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'partners');

        return response()->json($this->partnerService->delete($partner));
    }

    public function followUps(Request $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');

        return response()->json(['follow_ups' => $this->followUpService->list($request->string('event')->toString() ?: null)]);
    }

    public function audienceCount(Request $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');
        $validated = $request->validate(['event' => ['required', 'string', Rule::exists('events', 'slug')], 'audience' => ['required', Rule::in(FollowUp::AUDIENCES)]]);

        return response()->json(['count' => $this->followUpService->audienceCount(Event::where('slug', $validated['event'])->firstOrFail(), $validated['audience'])]);
    }

    public function createFollowUp(FollowUpRequest $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');

        return response()->json($this->followUpService->create($request->user(), $request->validated()), 201);
    }

    public function updateFollowUp(FollowUpRequest $request, FollowUp $followUp): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');

        return response()->json($this->followUpService->update($followUp, $request->validated()));
    }

    public function retryFollowUp(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');

        return response()->json($this->followUpService->retry($followUp));
    }

    public function deleteFollowUp(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');
        $followUp->delete();

        return response()->json(['message' => 'Follow-up deleted.']);
    }

    public function automaticFollowUps(Request $request, Event $event): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'follow_ups');

        return response()->json($this->followUpService->setUpAutomatic($request->user(), $event));
    }
}

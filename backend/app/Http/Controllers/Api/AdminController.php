<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdminLoginRequest;
use App\Http\Requests\AdminUploadRequest;
use App\Http\Requests\BroadcastRequest;
use App\Http\Requests\EventContentRequest;
use App\Http\Requests\EventDetailsRequest;
use App\Http\Requests\PartnerInquiryReviewRequest;
use App\Http\Requests\ReviewRequest;
use App\Http\Requests\ShopProductRequest;
use App\Models\Broadcast;
use App\Models\Event;
use App\Models\PartnerInquiry;
use App\Models\ShopProduct;
use App\Models\Testimonial;
use App\Models\User;
use App\Services\AdminService;
use App\Services\EventContentService;
use App\Services\ShopOrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function __construct(
        private readonly AdminService $adminService,
        private readonly EventContentService $eventContentService,
    ) {}

    public function events(Request $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user());

        return response()->json(['events' => $this->eventContentService->events()]);
    }

    public function updateEventContent(EventContentRequest $request, Event $event): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'events');

        return response()->json($this->eventContentService->update($event, $request->validated()));
    }

    public function createEvent(EventDetailsRequest $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'events');

        return response()->json($this->eventContentService->create($request->validated()), 201);
    }

    public function updateEvent(EventDetailsRequest $request, Event $event): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'events');

        return response()->json($this->eventContentService->updateDetails($event, $request->validated()));
    }

    public function deleteEvent(Request $request, Event $event): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), 'events');

        return response()->json($this->eventContentService->delete($event));
    }

    public function upload(AdminUploadRequest $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), ['events', 'media', 'merch', 'partners']);

        return response()->json($this->eventContentService->upload($request->file('image')), 201);
    }

    public function login(AdminLoginRequest $request): JsonResponse
    {
        return response()->json($this->adminService->login(
            $request->string('email')->toString(),
            $request->string('password')->toString(),
            $request->input('device_name'),
        ));
    }

    public function overview(Request $request): JsonResponse
    {
        $slug = $request->string('event')->toString();
        $event = $slug !== '' ? Event::where('slug', $slug)->firstOrFail() : null;

        return response()->json($this->adminService->overview($request->user(), $event));
    }

    public function registrants(Request $request): JsonResponse
    {
        return response()->json(['registrants' => $this->adminService->registrants($request->user(), $request->input('status'))]);
    }

    public function reviewRegistrant(ReviewRequest $request, User $registrant): JsonResponse
    {
        return response()->json($this->adminService->reviewRegistrant($request->user(), $registrant, $request->string('status')->toString()));
    }

    public function testimonials(Request $request): JsonResponse
    {
        return response()->json(['testimonials' => $this->adminService->testimonials($request->user())]);
    }

    public function reviewTestimonial(ReviewRequest $request, Testimonial $testimonial): JsonResponse
    {
        return response()->json($this->adminService->reviewTestimonial($request->user(), $testimonial, $request->string('status')->toString()));
    }

    public function broadcasts(Request $request): JsonResponse
    {
        return response()->json(['broadcasts' => $this->adminService->broadcasts($request->user())]);
    }

    public function createBroadcast(BroadcastRequest $request): JsonResponse
    {
        return response()->json($this->adminService->createBroadcast($request->user(), $request->validated()), 201);
    }

    public function deleteBroadcast(Request $request, Broadcast $broadcast): JsonResponse
    {
        return response()->json($this->adminService->deleteBroadcast($request->user(), $broadcast));
    }

    public function shopProducts(Request $request): JsonResponse
    {
        return response()->json(['products' => $this->adminService->shopProducts($request->user())]);
    }

    public function createShopProduct(ShopProductRequest $request): JsonResponse
    {
        return response()->json($this->adminService->createShopProduct($request->user(), $request->validated()), 201);
    }

    public function updateShopProduct(ShopProductRequest $request, ShopProduct $product): JsonResponse
    {
        return response()->json($this->adminService->updateShopProduct($request->user(), $product, $request->validated()));
    }

    public function deleteShopProduct(Request $request, ShopProduct $product): JsonResponse
    {
        return response()->json($this->adminService->deleteShopProduct($request->user(), $product));
    }

    public function partnerInquiries(Request $request): JsonResponse
    {
        return response()->json(['inquiries' => $this->adminService->partnerInquiries($request->user())]);
    }

    public function shopOrders(Request $request): JsonResponse
    {
        $this->adminService->ensureAdmin($request->user(), ['finance', 'merch']);

        return response()->json(['orders' => $this->adminService->withOrderEvents(app(ShopOrderService::class)->adminOrders($request->user()))]);
    }

    public function reviewPartnerInquiry(PartnerInquiryReviewRequest $request, PartnerInquiry $inquiry): JsonResponse
    {
        return response()->json($this->adminService->reviewPartnerInquiry($request->user(), $inquiry, $request->string('status')->toString()));
    }
}

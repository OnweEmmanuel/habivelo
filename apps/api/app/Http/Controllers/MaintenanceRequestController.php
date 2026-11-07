<?php

namespace App\Http\Controllers;

use App\Models\MaintenanceRequest;
use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Services\TenancyService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MaintenanceRequestController extends Controller
{
    /** How many of a tenant's past reports the public page shows. */
    private const PUBLIC_RECENT_LIMIT = 5;

    public function __construct(private readonly TenancyService $tenancies) {}

    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $status = $request->query('status');

        $rows = MaintenanceRequest::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $userId))
            ->with(['property:id,name,address,user_id', 'tenant:id,name,email,phone'])
            ->when(
                is_string($status) && $status !== '' && $status !== 'all',
                fn ($q) => $q->where('status', $status),
            )
            ->orderByRaw("case status when 'queued' then 0 when 'in_progress' then 1 when 'done' then 2 else 3 end")
            ->orderByDesc('created_at')
            ->get();

        $openCount = MaintenanceRequest::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $userId))
            ->whereIn('status', [MaintenanceRequest::STATUS_QUEUED, MaintenanceRequest::STATUS_IN_PROGRESS])
            ->count();

        return response()->json([
            'requests' => $rows->map(fn (MaintenanceRequest $row) => $this->serialize($row))->values(),
            'open_count' => $openCount,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'property_id' => ['required', 'integer'],
            'tenant_id' => ['nullable', 'integer'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'priority' => ['nullable', Rule::in([
                MaintenanceRequest::PRIORITY_LOW,
                MaintenanceRequest::PRIORITY_MEDIUM,
                MaintenanceRequest::PRIORITY_HIGH,
            ])],
            'status' => ['nullable', Rule::in([
                MaintenanceRequest::STATUS_QUEUED,
                MaintenanceRequest::STATUS_IN_PROGRESS,
                MaintenanceRequest::STATUS_DONE,
                MaintenanceRequest::STATUS_CANCELLED,
            ])],
        ]);

        $property = Property::query()
            ->where('user_id', $user->id)
            ->whereKey($validated['property_id'])
            ->firstOrFail();

        $tenantId = $validated['tenant_id'] ?? null;
        if ($tenantId !== null) {
            Tenant::query()
                ->where('user_id', $user->id)
                ->whereKey($tenantId)
                ->firstOrFail();
        }

        $row = MaintenanceRequest::create([
            'property_id' => $property->id,
            'tenant_id' => $tenantId,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'priority' => $validated['priority'] ?? MaintenanceRequest::PRIORITY_MEDIUM,
            'status' => $validated['status'] ?? MaintenanceRequest::STATUS_QUEUED,
            'source' => MaintenanceRequest::SOURCE_LANDLORD,
        ]);

        $row->load(['property:id,name,address,user_id', 'tenant:id,name,email,phone']);

        return response()->json(['request' => $this->serialize($row)], 201);
    }

    public function update(Request $request, MaintenanceRequest $maintenanceRequest): JsonResponse
    {
        $this->authorizeOwner($request, $maintenanceRequest);

        $validated = $request->validate([
            'property_id' => ['sometimes', 'integer'],
            'tenant_id' => ['nullable', 'integer'],
            'title' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'priority' => ['sometimes', Rule::in([
                MaintenanceRequest::PRIORITY_LOW,
                MaintenanceRequest::PRIORITY_MEDIUM,
                MaintenanceRequest::PRIORITY_HIGH,
            ])],
            'status' => ['sometimes', Rule::in([
                MaintenanceRequest::STATUS_QUEUED,
                MaintenanceRequest::STATUS_IN_PROGRESS,
                MaintenanceRequest::STATUS_DONE,
                MaintenanceRequest::STATUS_CANCELLED,
            ])],
        ]);

        if (array_key_exists('property_id', $validated)) {
            Property::query()
                ->where('user_id', $request->user()->id)
                ->whereKey($validated['property_id'])
                ->firstOrFail();
        }

        if (array_key_exists('tenant_id', $validated) && $validated['tenant_id'] !== null) {
            Tenant::query()
                ->where('user_id', $request->user()->id)
                ->whereKey($validated['tenant_id'])
                ->firstOrFail();
        }

        $maintenanceRequest->fill($validated);
        $maintenanceRequest->save();
        $maintenanceRequest->load(['property:id,name,address,user_id', 'tenant:id,name,email,phone']);

        return response()->json(['request' => $this->serialize($maintenanceRequest)]);
    }

    public function destroy(Request $request, MaintenanceRequest $maintenanceRequest): JsonResponse
    {
        $this->authorizeOwner($request, $maintenanceRequest);
        $maintenanceRequest->delete();

        return response()->json(['message' => 'Maintenance request deleted.']);
    }

    public function publicShow(string $token): JsonResponse
    {
        $this->tenancies->completeExpired();

        $tenant = Tenant::query()
            ->where('request_token', $token)
            ->firstOrFail();

        $active = $this->currentActiveTenancy($tenant->id)
            ->with('property:id,name,address')
            ->first();

        // Only this tenant's own reports, newest first, so they can see what happened to them.
        $recent = MaintenanceRequest::query()
            ->where('tenant_id', $tenant->id)
            ->latest()
            ->limit(self::PUBLIC_RECENT_LIMIT)
            ->get(['id', 'title', 'status', 'priority', 'created_at', 'updated_at']);

        return response()->json([
            'tenant' => [
                'name' => $tenant->name,
            ],
            'property' => $active?->property ? [
                'name' => $active->property->name,
                'address' => $active->property->address,
            ] : null,
            'can_submit' => $active !== null,
            'recent_requests' => $recent->map(fn (MaintenanceRequest $row) => [
                'id' => $row->id,
                'title' => $row->title,
                'status' => $row->status,
                'priority' => $row->priority,
                'created_at' => $row->created_at?->toIso8601String(),
                'updated_at' => $row->updated_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    public function publicStore(Request $request, string $token): JsonResponse
    {
        $this->tenancies->completeExpired();

        $tenant = Tenant::query()
            ->where('request_token', $token)
            ->firstOrFail();

        $active = $this->currentActiveTenancy($tenant->id)->first();

        if (! $active) {
            return response()->json([
                'message' => 'This tenant does not have an active property agreement, so requests cannot be submitted right now.',
            ], 422);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'priority' => ['nullable', Rule::in([
                MaintenanceRequest::PRIORITY_LOW,
                MaintenanceRequest::PRIORITY_MEDIUM,
                MaintenanceRequest::PRIORITY_HIGH,
            ])],
        ]);

        $row = MaintenanceRequest::create([
            'property_id' => $active->property_id,
            'tenant_id' => $tenant->id,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'priority' => $validated['priority'] ?? MaintenanceRequest::PRIORITY_MEDIUM,
            'status' => MaintenanceRequest::STATUS_QUEUED,
            'source' => MaintenanceRequest::SOURCE_TENANT,
        ]);

        return response()->json([
            'message' => 'Maintenance request submitted. Your landlord has been notified in Habivelo.',
            'request' => [
                'id' => $row->id,
                'title' => $row->title,
                'status' => $row->status,
            ],
        ], 201);
    }

    private function authorizeOwner(Request $request, MaintenanceRequest $maintenanceRequest): void
    {
        $maintenanceRequest->loadMissing('property');

        if (! $maintenanceRequest->property || $maintenanceRequest->property->user_id !== $request->user()->id) {
            abort(404);
        }
    }

    /**
     * @return Builder<Tenancy>
     */
    private function currentActiveTenancy(int $tenantId)
    {
        return Tenancy::query()
            ->where('tenant_id', $tenantId)
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->whereDate('end_date', '>=', Carbon::today());
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(MaintenanceRequest $row): array
    {
        return [
            'id' => $row->id,
            'title' => $row->title,
            'description' => $row->description,
            'priority' => $row->priority,
            'status' => $row->status,
            'source' => $row->source,
            'property' => $row->property ? [
                'id' => $row->property->id,
                'name' => $row->property->name,
                'address' => $row->property->address,
            ] : null,
            'tenant' => $row->tenant ? [
                'id' => $row->tenant->id,
                'name' => $row->tenant->name,
                'email' => $row->tenant->email,
                'phone' => $row->tenant->phone,
            ] : null,
            'created_at' => $row->created_at?->toIso8601String(),
            'updated_at' => $row->updated_at?->toIso8601String(),
        ];
    }
}

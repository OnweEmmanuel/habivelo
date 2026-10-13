<?php

namespace App\Http\Controllers;

use App\Models\Property;
use App\Models\Tenancy;
use App\Services\TenancyService;
use App\Support\PlanLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PropertyController extends Controller
{
    public function __construct(private readonly TenancyService $tenancies) {}

    public function index(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $properties = Property::query()
            ->where('user_id', $request->user()->id)
            ->withCount([
                'tenancies as active_tenancies_count' => fn ($q) => $q->where('status', Tenancy::STATUS_ACTIVE),
            ])
            ->with([
                'tenancies' => fn ($q) => $q
                    ->where('status', Tenancy::STATUS_ACTIVE)
                    ->with('tenant:id,name,email'),
            ])
            ->orderBy('name')
            ->get();

        $user = $request->user();

        return response()->json([
            'properties' => $properties->map(fn (Property $property) => $this->serialize($property)),
            'limits' => [
                'plan' => $user->plan ?? 'free',
                'max_properties' => PlanLimits::isPro($user) ? null : PlanLimits::FREE_PROPERTY_LIMIT,
                'max_tenancies' => PlanLimits::isPro($user) ? null : PlanLimits::FREE_TENANCY_LIMIT,
                'can_add' => PlanLimits::canAddProperty($user),
                'can_add_tenancy' => PlanLimits::canAddTenancy($user),
                'active_tenancies' => PlanLimits::activeTenancyCount($user),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! PlanLimits::canAddProperty($user)) {
            return response()->json(PlanLimits::propertyLimitPayload(), 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
        ]);

        $property = Property::create([
            'user_id' => $user->id,
            'name' => $validated['name'],
            'address' => $validated['address'] ?? null,
        ]);

        return response()->json(['property' => $this->serialize($property->fresh())], 201);
    }

    public function show(Request $request, Property $property): JsonResponse
    {
        $this->tenancies->completeExpired();
        $this->authorizeOwner($request, $property);

        $property->load([
            'tenancies' => fn ($q) => $q->with('tenant:id,name,email,phone')->orderByDesc('start_date'),
        ]);

        return response()->json(['property' => $this->serialize($property, detailed: true)]);
    }

    public function update(Request $request, Property $property): JsonResponse
    {
        $this->authorizeOwner($request, $property);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
        ]);

        $property->fill($validated);
        $property->save();

        return response()->json(['property' => $this->serialize($property->fresh())]);
    }

    public function destroy(Request $request, Property $property): JsonResponse
    {
        $this->authorizeOwner($request, $property);

        $hasActive = $property->tenancies()->where('status', Tenancy::STATUS_ACTIVE)->exists();
        if ($hasActive) {
            return response()->json([
                'message' => 'End the active tenancy before deleting this property.',
            ], 422);
        }

        $property->delete();

        return response()->json(['message' => 'Property deleted.']);
    }

    private function authorizeOwner(Request $request, Property $property): void
    {
        if ($property->user_id !== $request->user()->id) {
            abort(404);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Property $property, bool $detailed = false): array
    {
        $activeTenancies = $property->relationLoaded('tenancies')
            ? $property->tenancies->where('status', Tenancy::STATUS_ACTIVE)->values()
            : collect();

        $payload = [
            'id' => $property->id,
            'name' => $property->name,
            'address' => $property->address,
            'active_tenancies_count' => (int) ($property->active_tenancies_count ?? $activeTenancies->count()),
            'active_tenancies' => $activeTenancies->map(fn (Tenancy $tenancy) => [
                'id' => $tenancy->id,
                'rent_amount' => (float) $tenancy->rent_amount,
                'rent_due_day' => $tenancy->rent_due_day,
                'start_date' => $tenancy->start_date?->toDateString(),
                'end_date' => $tenancy->end_date?->toDateString(),
                'status' => $tenancy->status,
                'tenant' => $tenancy->tenant ? [
                    'id' => $tenancy->tenant->id,
                    'name' => $tenancy->tenant->name,
                    'email' => $tenancy->tenant->email,
                ] : null,
            ])->values(),
            'created_at' => $property->created_at,
            'updated_at' => $property->updated_at,
        ];

        if ($detailed && $property->relationLoaded('tenancies')) {
            $payload['tenancies'] = $property->tenancies->map(fn (Tenancy $tenancy) => [
                'id' => $tenancy->id,
                'status' => $tenancy->status,
                'rent_amount' => (float) $tenancy->rent_amount,
                'rent_due_day' => $tenancy->rent_due_day,
                'start_date' => $tenancy->start_date?->toDateString(),
                'end_date' => $tenancy->end_date?->toDateString(),
                'tenant' => $tenancy->tenant ? [
                    'id' => $tenancy->tenant->id,
                    'name' => $tenancy->tenant->name,
                    'email' => $tenancy->tenant->email,
                    'phone' => $tenancy->tenant->phone,
                ] : null,
            ])->values();
        }

        return $payload;
    }
}

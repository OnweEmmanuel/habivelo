<?php

namespace App\Http\Controllers;

use App\Models\Tenancy;
use App\Models\Tenant;
use App\Services\TenancyService;
use App\Support\PlanLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TenantController extends Controller
{
    public function __construct(private readonly TenancyService $tenancies) {}

    public function index(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $tenants = Tenant::query()
            ->where('user_id', $request->user()->id)
            ->with([
                'tenancies' => fn ($q) => $q
                    ->where('status', Tenancy::STATUS_ACTIVE)
                    ->with('property:id,name,address'),
            ])
            ->orderBy('name')
            ->get();

        return response()->json([
            'tenants' => $tenants->map(fn (Tenant $tenant) => $this->serialize($tenant)),
            'limits' => [
                'plan' => $request->user()->plan ?? 'free',
                'max_tenants' => PlanLimits::isPro($request->user()) ? null : PlanLimits::FREE_TENANT_LIMIT,
                'max_tenancies' => PlanLimits::isPro($request->user()) ? null : PlanLimits::FREE_TENANCY_LIMIT,
                'can_add' => PlanLimits::canAddTenant($request->user()),
                'can_add_tenancy' => PlanLimits::canAddTenancy($request->user()),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! PlanLimits::canAddTenant($user)) {
            return response()->json(PlanLimits::tenantLimitPayload(), 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        $tenant = Tenant::create([
            'user_id' => $user->id,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
        ]);

        return response()->json(['tenant' => $this->serialize($tenant->fresh())], 201);
    }

    public function show(Request $request, Tenant $tenant): JsonResponse
    {
        $this->tenancies->completeExpired();
        $this->authorizeOwner($request, $tenant);

        $tenant->load([
            'tenancies' => fn ($q) => $q->with('property:id,name,address')->orderByDesc('start_date'),
        ]);

        return response()->json(['tenant' => $this->serialize($tenant, detailed: true)]);
    }

    public function update(Request $request, Tenant $tenant): JsonResponse
    {
        $this->authorizeOwner($request, $tenant);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        $tenant->fill($validated);
        $tenant->save();

        return response()->json(['tenant' => $this->serialize($tenant->fresh())]);
    }

    public function destroy(Request $request, Tenant $tenant): JsonResponse
    {
        $this->authorizeOwner($request, $tenant);

        $hasActive = $tenant->tenancies()->where('status', Tenancy::STATUS_ACTIVE)->exists();
        if ($hasActive) {
            return response()->json([
                'message' => 'End the active tenancy before deleting this tenant.',
            ], 422);
        }

        $tenant->delete();

        return response()->json(['message' => 'Tenant deleted.']);
    }

    private function authorizeOwner(Request $request, Tenant $tenant): void
    {
        if ($tenant->user_id !== $request->user()->id) {
            abort(404);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Tenant $tenant, bool $detailed = false): array
    {
        $active = $tenant->relationLoaded('tenancies')
            ? $tenant->tenancies->firstWhere('status', Tenancy::STATUS_ACTIVE)
            : null;

        $payload = [
            'id' => $tenant->id,
            'name' => $tenant->name,
            'email' => $tenant->email,
            'phone' => $tenant->phone,
            'payment_reference' => $tenant->payment_reference,
            'request_url' => $tenant->request_token ? $tenant->requestUrl() : null,
            'active_property' => $active?->property ? [
                'id' => $active->property->id,
                'name' => $active->property->name,
                'address' => $active->property->address,
            ] : null,
            'active_tenancy' => $active ? [
                'id' => $active->id,
                'rent_amount' => (float) $active->rent_amount,
                'rent_due_day' => $active->rent_due_day,
                'start_date' => $active->start_date?->toDateString(),
                'end_date' => $active->end_date?->toDateString(),
                'status' => $active->status,
            ] : null,
            'created_at' => $tenant->created_at,
            'updated_at' => $tenant->updated_at,
        ];

        if ($detailed && $tenant->relationLoaded('tenancies')) {
            $payload['tenancies'] = $tenant->tenancies->map(fn (Tenancy $tenancy) => [
                'id' => $tenancy->id,
                'status' => $tenancy->status,
                'rent_amount' => (float) $tenancy->rent_amount,
                'rent_due_day' => $tenancy->rent_due_day,
                'start_date' => $tenancy->start_date?->toDateString(),
                'end_date' => $tenancy->end_date?->toDateString(),
                'property' => $tenancy->property ? [
                    'id' => $tenancy->property->id,
                    'name' => $tenancy->property->name,
                    'address' => $tenancy->property->address,
                ] : null,
            ])->values();
        }

        return $payload;
    }
}

<?php

namespace App\Http\Controllers;

use App\Models\Tenancy;
use App\Services\TenancyService;
use App\Support\PlanLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TenancyController extends Controller
{
    public function __construct(private readonly TenancyService $tenancies) {}

    public function index(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $user = $request->user();
        $rows = Tenancy::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->with(['property:id,name,address', 'tenant:id,name,email'])
            ->orderByDesc('start_date')
            ->get();

        return response()->json([
            'tenancies' => $rows->map(fn (Tenancy $tenancy) => $this->serialize($tenancy)),
            'limits' => [
                'plan' => $user->plan ?? 'free',
                'max_tenancies' => PlanLimits::isPro($user) ? null : PlanLimits::FREE_TENANCY_LIMIT,
                'active_count' => PlanLimits::activeTenancyCount($user),
                'can_add' => PlanLimits::canAddTenancy($user),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! PlanLimits::canAddTenancy($user)) {
            return response()->json(PlanLimits::tenancyLimitPayload(), 403);
        }

        $validated = $request->validate([
            'property_id' => ['required', 'integer'],
            'tenant_id' => ['required', 'integer'],
            'rent_amount' => ['required', 'numeric', 'min:0'],
            'rent_due_day' => ['required', 'integer', 'min:1', 'max:28'],
            'start_date' => ['required', 'date'],
            'duration_months' => ['nullable', 'integer', 'in:1,6,12', 'required_without:end_date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date', 'required_without:duration_months'],
        ]);

        $tenancy = $this->tenancies->create($user, $validated);
        $tenancy->load(['property:id,name,address', 'tenant:id,name,email']);

        return response()->json(['tenancy' => $this->serialize($tenancy)], 201);
    }

    public function update(Request $request, Tenancy $tenancy): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => ['sometimes', 'integer'],
            'rent_amount' => ['sometimes', 'numeric', 'min:0'],
            'rent_due_day' => ['sometimes', 'integer', 'min:1', 'max:28'],
            'start_date' => ['sometimes', 'date'],
            'duration_months' => ['nullable', 'integer', 'in:1,6,12'],
            'end_date' => ['nullable', 'date'],
        ]);

        $updated = $this->tenancies->update($request->user(), $tenancy, $validated);
        $updated->load(['property:id,name,address', 'tenant:id,name,email']);

        return response()->json(['tenancy' => $this->serialize($updated)]);
    }

    public function renew(Request $request, Tenancy $tenancy): JsonResponse
    {
        $validated = $request->validate([
            'duration_months' => ['nullable', 'integer', 'in:1,6,12', 'required_without:end_date'],
            'end_date' => ['nullable', 'date', 'required_without:duration_months'],
            'start_date' => ['nullable', 'date'],
            'rent_amount' => ['nullable', 'numeric', 'min:0'],
            'rent_due_day' => ['nullable', 'integer', 'min:1', 'max:28'],
        ]);

        $renewed = $this->tenancies->renew($request->user(), $tenancy, $validated);
        $renewed->load(['property:id,name,address', 'tenant:id,name,email']);

        return response()->json(['tenancy' => $this->serialize($renewed)], 201);
    }

    public function end(Request $request, Tenancy $tenancy): JsonResponse
    {
        $ended = $this->tenancies->end($request->user(), $tenancy);
        $ended->load(['property:id,name,address', 'tenant:id,name,email']);

        return response()->json(['tenancy' => $this->serialize($ended)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(Tenancy $tenancy): array
    {
        return [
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
            'tenant' => $tenancy->tenant ? [
                'id' => $tenancy->tenant->id,
                'name' => $tenancy->tenant->name,
                'email' => $tenancy->tenant->email,
            ] : null,
        ];
    }
}

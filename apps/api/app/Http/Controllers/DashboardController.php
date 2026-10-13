<?php

namespace App\Http\Controllers;

use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Services\TenancyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly TenancyService $tenancies) {}

    public function __invoke(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $user = $request->user();
        $monthLabels = $this->lastSixMonthLabels();
        $monthName = now()->format('F Y');

        $propertyCount = Property::query()->where('user_id', $user->id)->count();
        $tenantCount = Tenant::query()->where('user_id', $user->id)->count();

        $activeTenancies = Tenancy::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->with(['property:id,name', 'tenant:id,name'])
            ->get();

        $expiring = $activeTenancies
            ->filter(fn (Tenancy $t) => $t->daysUntilExpiry() > 0 && $t->daysUntilExpiry() <= 30)
            ->take(5)
            ->map(fn (Tenancy $t) => [
                'title' => $t->tenant?->name ?? 'Tenant',
                'subtitle' => ($t->property?->name ?? 'Property').' · ends '.$t->end_date?->toDateString(),
                'meta' => $t->daysUntilExpiry().' days left',
            ])
            ->values();

        return response()->json([
            'greeting_name' => explode(' ', trim($user->name))[0] ?: $user->name,
            'month_label' => $monthName,
            'currency' => $user->preferred_currency ?: 'NGN',
            'base_currency' => 'NGN',
            'property_count' => $propertyCount,
            'tenant_count' => $tenantCount,
            'open_repairs' => 0,
            'expected' => 0,
            'collected' => 0,
            'outstanding' => 0,
            'overdue' => 0,
            'overdue_count' => 0,
            'collected_count' => 0,
            'expected_count' => 0,
            'series' => collect($monthLabels)->map(fn (string $month) => [
                'month' => $month,
                'expected' => 0,
                'collected' => 0,
            ])->values(),
            'upcoming' => [],
            'attention' => [
                'overdue' => [],
                'expiring' => $expiring,
                'repairs' => [],
            ],
            'empty' => $propertyCount === 0,
            'setup' => [
                'has_properties' => $propertyCount > 0,
                'has_tenants' => $tenantCount > 0,
                'has_rent' => false,
                'has_active_tenancy' => $activeTenancies->isNotEmpty(),
            ],
            'empty_cta' => [
                'title' => 'Add your first property',
                'body' => 'Properties are the anchor of Habivelo — tenants, rent records and maintenance all attach to them.',
                'action_label' => 'Add a property',
                'action_path' => '/app/properties',
            ],
        ]);
    }

    /**
     * @return list<string>
     */
    private function lastSixMonthLabels(): array
    {
        $labels = [];
        $cursor = now()->startOfMonth()->subMonths(5);

        for ($i = 0; $i < 6; $i++) {
            $labels[] = $cursor->copy()->addMonths($i)->format('Y-m');
        }

        return $labels;
    }
}

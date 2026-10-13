<?php

namespace App\Http\Controllers;

use App\Models\MaintenanceRequest;
use App\Models\Property;
use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Services\RentChargeService;
use App\Services\TenancyService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    public function __construct(
        private readonly TenancyService $tenancies,
        private readonly RentChargeService $charges,
    ) {}

    public function __invoke(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $user = $request->user();
        $today = Carbon::today();
        $monthStart = $today->copy()->startOfMonth();
        $monthEnd = $today->copy()->endOfMonth();
        $monthName = $today->format('F Y');

        $propertyCount = Property::query()->where('user_id', $user->id)->count();
        $tenantCount = Tenant::query()->where('user_id', $user->id)->count();

        $activeTenancies = Tenancy::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->with(['property:id,name', 'tenant:id,name'])
            ->get();

        foreach ($activeTenancies as $tenancy) {
            $this->charges->syncSchedule($tenancy);
        }

        $charges = $this->ownedCharges($user->id);

        $thisMonth = $charges->filter(
            fn (RentCharge $charge) => $charge->due_date->betweenIncluded($monthStart, $monthEnd),
        );

        $expected = (float) $thisMonth->sum('amount');
        $collected = (float) $thisMonth->where('status', RentCharge::STATUS_PAID)->sum('amount');
        $outstanding = (float) $thisMonth->where('status', RentCharge::STATUS_PENDING)->sum('amount');

        $thisMonthPending = $thisMonth->where('status', RentCharge::STATUS_PENDING);
        $thisMonthOverdue = $thisMonthPending->filter(fn (RentCharge $charge) => $charge->due_date->lt($today));
        $thisMonthOpen = $thisMonthPending->filter(fn (RentCharge $charge) => $charge->due_date->gte($today));

        $overdueCharges = $charges
            ->filter(fn (RentCharge $charge) => $charge->status === RentCharge::STATUS_PENDING
                && $charge->due_date->lt($today))
            ->sortBy('due_date')
            ->values();

        $overdue = (float) $overdueCharges->sum('amount');
        $collectedCount = $thisMonth->where('status', RentCharge::STATUS_PAID)->count();
        $expectedCount = $thisMonth->count();
        $percent = $expected > 0 ? (int) round(($collected / $expected) * 100) : 0;

        $series = $this->activitySeries($charges, $today);

        $upcomingWindowEnd = $today->copy()->addDays(14);
        $upcoming = $charges
            ->filter(function (RentCharge $charge) use ($today, $upcomingWindowEnd) {
                if ($charge->status !== RentCharge::STATUS_PENDING) {
                    return false;
                }

                return $charge->due_date->lte($upcomingWindowEnd);
            })
            ->sortBy('due_date')
            ->take(6)
            ->map(fn (RentCharge $charge) => [
                'tenant' => $charge->tenancy?->tenant?->name ?? 'Tenant',
                'property' => $charge->tenancy?->property?->name ?? 'Property',
                'amount' => (float) $charge->amount,
                'due_date' => $charge->due_date?->toDateString(),
                'status' => $charge->displayStatus($today),
            ])
            ->values();

        $attentionOverdue = $overdueCharges
            ->take(5)
            ->map(fn (RentCharge $charge) => [
                'title' => $charge->tenancy?->tenant?->name ?? 'Tenant',
                'subtitle' => ($charge->tenancy?->property?->name ?? 'Property').' · due '.$charge->due_date?->toDateString(),
                'amount' => (float) $charge->amount,
            ])
            ->values();

        $expiring = $activeTenancies
            ->filter(fn (Tenancy $t) => $t->daysUntilExpiry() > 0 && $t->daysUntilExpiry() <= 30)
            ->take(5)
            ->map(fn (Tenancy $t) => [
                'title' => $t->tenant?->name ?? 'Tenant',
                'subtitle' => ($t->property?->name ?? 'Property').' · ends '.$t->end_date?->toDateString(),
                'meta' => $t->daysUntilExpiry().' days left',
            ])
            ->values();

        $openRepairs = MaintenanceRequest::query()
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->whereIn('status', [MaintenanceRequest::STATUS_QUEUED, MaintenanceRequest::STATUS_IN_PROGRESS])
            ->with(['property:id,name', 'tenant:id,name'])
            ->orderByRaw("case status when 'queued' then 0 when 'in_progress' then 1 else 2 end")
            ->orderByDesc('created_at')
            ->get();

        $attentionRepairs = $openRepairs
            ->take(5)
            ->map(fn (MaintenanceRequest $row) => [
                'title' => $row->title,
                'subtitle' => ($row->property?->name ?? 'Property')
                    .($row->tenant ? ' · '.$row->tenant->name : ''),
                'status' => str_replace('_', ' ', $row->status),
            ])
            ->values();

        $hasRent = $charges->isNotEmpty();

        return response()->json([
            'greeting_name' => explode(' ', trim($user->name))[0] ?: $user->name,
            'month_label' => $monthName,
            'currency' => $user->preferred_currency ?: 'NGN',
            'base_currency' => 'NGN',
            'property_count' => $propertyCount,
            'tenant_count' => $tenantCount,
            'open_repairs' => $openRepairs->count(),
            'expected' => $expected,
            'collected' => $collected,
            'outstanding' => $outstanding,
            'overdue' => $overdue,
            'overdue_count' => $overdueCharges->count(),
            'collected_count' => $collectedCount,
            'expected_count' => $expectedCount,
            'collection' => [
                'percent' => $percent,
                'expected' => $expected,
                'collected' => $collected,
                'expected_count' => $expectedCount,
                'collected_count' => $collectedCount,
                'status_mix' => [
                    'paid' => [
                        'amount' => $collected,
                        'count' => $collectedCount,
                    ],
                    'outstanding' => [
                        'amount' => (float) $thisMonthOpen->sum('amount'),
                        'count' => $thisMonthOpen->count(),
                    ],
                    'overdue' => [
                        'amount' => (float) $thisMonthOverdue->sum('amount'),
                        'count' => $thisMonthOverdue->count(),
                    ],
                ],
            ],
            'series' => $series->values(),
            'show_history' => $series->isNotEmpty(),
            'upcoming' => $upcoming,
            'attention' => [
                'overdue' => $attentionOverdue,
                'expiring' => $expiring,
                'repairs' => $attentionRepairs,
            ],
            'empty' => $propertyCount === 0,
            'setup' => [
                'has_properties' => $propertyCount > 0,
                'has_tenants' => $tenantCount > 0,
                'has_rent' => $hasRent,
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
     * @return Collection<int, RentCharge>
     */
    private function ownedCharges(int $userId): Collection
    {
        return RentCharge::query()
            ->whereHas('tenancy.property', fn ($q) => $q->where('user_id', $userId))
            ->with(['tenancy.property:id,name,user_id', 'tenancy.tenant:id,name'])
            ->get();
    }

    /**
     * Months from the first charge through the current month, capped at six.
     *
     * @param  Collection<int, RentCharge>  $charges
     * @return Collection<int, array{month: string, expected: float, collected: float}>
     */
    private function activitySeries(Collection $charges, Carbon $today): Collection
    {
        if ($charges->isEmpty()) {
            return collect();
        }

        /** @var Carbon $firstDue */
        $firstDue = $charges->min('due_date');
        $start = $firstDue->copy()->startOfMonth();
        $end = $today->copy()->startOfMonth();
        $earliestAllowed = $end->copy()->subMonths(5);

        if ($start->lt($earliestAllowed)) {
            $start = $earliestAllowed;
        }

        $labels = [];
        $cursor = $start->copy();

        while ($cursor->lte($end)) {
            $labels[] = $cursor->format('Y-m');
            $cursor->addMonth();
        }

        return collect($labels)
            ->map(function (string $month) use ($charges) {
                [$year, $monthNum] = array_map('intval', explode('-', $month));
                $monthStart = Carbon::create($year, $monthNum, 1)->startOfMonth();
                $monthEnd = $monthStart->copy()->endOfMonth();
                $inMonth = $charges->filter(
                    fn (RentCharge $charge) => $charge->due_date->betweenIncluded($monthStart, $monthEnd),
                );

                return [
                    'month' => $month,
                    'expected' => (float) $inMonth->sum('amount'),
                    'collected' => (float) $inMonth->where('status', RentCharge::STATUS_PAID)->sum('amount'),
                ];
            })
            ->filter(fn (array $row) => $row['expected'] > 0 || $row['collected'] > 0)
            ->values();
    }
}

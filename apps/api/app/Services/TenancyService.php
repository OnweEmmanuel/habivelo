<?php

namespace App\Services;

use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Validation\ValidationException;

class TenancyService
{
    public function __construct(private readonly RentChargeService $rentCharges) {}

    public function completeExpired(): void
    {
        Tenancy::query()
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->whereDate('end_date', '<', Carbon::today())
            ->update(['status' => Tenancy::STATUS_COMPLETED]);
    }

    /**
     * @param  array{
     *     property_id: int,
     *     tenant_id: int,
     *     rent_amount: float|string,
     *     rent_due_day: int,
     *     start_date: string,
     *     end_date?: string|null,
     *     duration_months?: int|null
     * }  $data
     */
    public function create(User $user, array $data): Tenancy
    {
        $property = $this->ownedProperty($user, (int) $data['property_id']);
        $tenant = $this->ownedTenant($user, (int) $data['tenant_id']);

        $start = Carbon::parse($data['start_date'])->startOfDay();
        $end = $this->resolveEndDate($start, $data);

        $this->assertNoActiveConflicts($property->id, $tenant->id, $start, $end);

        $tenancy = Tenancy::create([
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => $data['rent_amount'],
            'rent_due_day' => $data['rent_due_day'],
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'status' => Tenancy::STATUS_ACTIVE,
        ]);

        $this->rentCharges->syncSchedule($tenancy);

        return $tenancy;
    }

    /**
     * @param  array{
     *     duration_months?: int|null,
     *     end_date?: string|null,
     *     rent_amount?: float|string|null,
     *     rent_due_day?: int|null,
     *     start_date?: string|null
     * }  $data
     */
    public function renew(User $user, Tenancy $tenancy, array $data): Tenancy
    {
        $this->assertOwnedTenancy($user, $tenancy);

        if (! $tenancy->isActive() && $tenancy->status !== Tenancy::STATUS_COMPLETED) {
            throw ValidationException::withMessages([
                'tenancy' => ['Only active or completed tenancies can be renewed.'],
            ]);
        }

        $start = isset($data['start_date'])
            ? Carbon::parse($data['start_date'])->startOfDay()
            : $tenancy->end_date->copy()->addDay()->startOfDay();

        $end = $this->resolveEndDate($start, $data);

        if ($tenancy->isActive()) {
            $tenancy->status = Tenancy::STATUS_COMPLETED;
            $tenancy->save();
        }

        $this->assertNoActiveConflicts(
            $tenancy->property_id,
            $tenancy->tenant_id,
            $start,
            $end,
            $tenancy->id,
        );

        $renewed = Tenancy::create([
            'property_id' => $tenancy->property_id,
            'tenant_id' => $tenancy->tenant_id,
            'rent_amount' => $data['rent_amount'] ?? $tenancy->rent_amount,
            'rent_due_day' => $data['rent_due_day'] ?? $tenancy->rent_due_day,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'status' => Tenancy::STATUS_ACTIVE,
        ]);

        $this->rentCharges->cancelFuturePending($tenancy);
        $this->rentCharges->syncSchedule($renewed);

        return $renewed;
    }

    public function end(User $user, Tenancy $tenancy): Tenancy
    {
        $this->assertOwnedTenancy($user, $tenancy);

        if ($tenancy->isActive()) {
            $tenancy->status = Tenancy::STATUS_COMPLETED;
            $tenancy->save();
            $this->rentCharges->cancelFuturePending($tenancy);
        }

        return $tenancy->fresh();
    }

    /**
     * @param  array{
     *     tenant_id?: int,
     *     rent_amount?: float|string,
     *     rent_due_day?: int,
     *     start_date?: string,
     *     end_date?: string|null,
     *     duration_months?: int|null
     * }  $data
     */
    public function update(User $user, Tenancy $tenancy, array $data): Tenancy
    {
        $this->assertOwnedTenancy($user, $tenancy);

        if (! $tenancy->isActive()) {
            throw ValidationException::withMessages([
                'tenancy' => ['Only active tenancies can be edited.'],
            ]);
        }

        $tenantId = isset($data['tenant_id']) ? (int) $data['tenant_id'] : $tenancy->tenant_id;
        $this->ownedTenant($user, $tenantId);

        $start = isset($data['start_date'])
            ? Carbon::parse($data['start_date'])->startOfDay()
            : $tenancy->start_date->copy()->startOfDay();

        $hasTerm = ! empty($data['end_date']) || ! empty($data['duration_months']);
        $end = $hasTerm
            ? $this->resolveEndDate($start, $data)
            : $tenancy->end_date->copy()->startOfDay();

        if ($end->lt($start)) {
            throw ValidationException::withMessages([
                'end_date' => ['End date must be on or after the start date. Choose a term when changing the start date.'],
            ]);
        }

        $this->assertNoActiveConflicts(
            $tenancy->property_id,
            $tenantId,
            $start,
            $end,
            $tenancy->id,
        );

        $tenancy->fill([
            'tenant_id' => $tenantId,
            'rent_amount' => $data['rent_amount'] ?? $tenancy->rent_amount,
            'rent_due_day' => $data['rent_due_day'] ?? $tenancy->rent_due_day,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
        ]);
        $tenancy->save();

        $this->rentCharges->syncSchedule($tenancy);

        return $tenancy->fresh();
    }

    public function ownedProperty(User $user, int $propertyId): Property
    {
        $property = Property::query()
            ->where('user_id', $user->id)
            ->whereKey($propertyId)
            ->first();

        if (! $property) {
            throw ValidationException::withMessages([
                'property_id' => ['Property not found.'],
            ]);
        }

        return $property;
    }

    public function ownedTenant(User $user, int $tenantId): Tenant
    {
        $tenant = Tenant::query()
            ->where('user_id', $user->id)
            ->whereKey($tenantId)
            ->first();

        if (! $tenant) {
            throw ValidationException::withMessages([
                'tenant_id' => ['Tenant not found.'],
            ]);
        }

        return $tenant;
    }

    public function assertOwnedTenancy(User $user, Tenancy $tenancy): void
    {
        $tenancy->loadMissing('property');

        if (! $tenancy->property || $tenancy->property->user_id !== $user->id) {
            abort(404);
        }
    }

    /**
     * @param  array{end_date?: string|null, duration_months?: int|null}  $data
     */
    private function resolveEndDate(Carbon $start, array $data): Carbon
    {
        if (! empty($data['end_date'])) {
            $end = Carbon::parse($data['end_date'])->startOfDay();
        } elseif (! empty($data['duration_months'])) {
            $end = $start->copy()->addMonths((int) $data['duration_months'])->subDay();
        } else {
            throw ValidationException::withMessages([
                'duration_months' => ['Choose a term length or provide an end date.'],
            ]);
        }

        if ($end->lt($start)) {
            throw ValidationException::withMessages([
                'end_date' => ['End date must be on or after the start date.'],
            ]);
        }

        return $end;
    }

    private function assertNoActiveConflicts(
        int $propertyId,
        int $tenantId,
        Carbon $start,
        Carbon $end,
        ?int $ignoreTenancyId = null,
    ): void {
        // Multiple tenants may share one property. A single tenant may only have one active agreement.
        $tenantBusy = Tenancy::query()
            ->where('tenant_id', $tenantId)
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->when($ignoreTenancyId, fn ($q) => $q->where('id', '!=', $ignoreTenancyId))
            ->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start)
            ->exists();

        if ($tenantBusy) {
            throw ValidationException::withMessages([
                'tenant_id' => ['This tenant already has an active tenancy overlapping those dates.'],
            ]);
        }
    }
}

<?php

namespace App\Services;

use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class RentChargeService
{
    public function syncSchedule(Tenancy $tenancy): void
    {
        $tenancy->refresh();

        $start = $tenancy->start_date->copy()->startOfDay();
        $end = $tenancy->end_date->copy()->startOfDay();
        $amount = $tenancy->rent_amount;
        $dueDay = (int) $tenancy->rent_due_day;

        $dates = $this->dueDatesBetween($start, $end, $dueDay);
        $existing = RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->get()
            ->keyBy(fn (RentCharge $charge) => $charge->due_date->toDateString());

        $keepIds = [];

        foreach ($dates as $dueDate) {
            $key = $dueDate->toDateString();
            $charge = $existing->get($key);

            if ($charge) {
                if (! $charge->isPaid() && (string) $charge->amount !== (string) $amount) {
                    $charge->amount = $amount;
                    $charge->save();
                }

                $keepIds[] = $charge->id;

                continue;
            }

            $created = RentCharge::create([
                'tenancy_id' => $tenancy->id,
                'due_date' => $key,
                'amount' => $amount,
                'status' => RentCharge::STATUS_PENDING,
            ]);
            $keepIds[] = $created->id;
        }

        // Drop pending charges that no longer match the schedule (term/due-day edits).
        // When the schedule is empty, never wipe all pending — only prune outside the window.
        $query = RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->where('status', RentCharge::STATUS_PENDING);

        if ($keepIds !== []) {
            $query->whereNotIn('id', $keepIds)->delete();

            return;
        }

        $query
            ->where(function ($inner) use ($start, $end) {
                $inner->whereDate('due_date', '<', $start->toDateString())
                    ->orWhereDate('due_date', '>', $end->toDateString());
            })
            ->delete();
    }

    public function cancelFuturePending(Tenancy $tenancy, ?Carbon $from = null): void
    {
        $from ??= Carbon::today();

        RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->where('status', RentCharge::STATUS_PENDING)
            ->whereDate('due_date', '>', $from)
            ->delete();
    }

    /**
     * @return Collection<int, RentCharge>
     */
    public function currentChargesForActiveTenancies(User $user): Collection
    {
        $tenancies = Tenancy::query()
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->with(['property:id,name,address,user_id', 'tenant:id,name,email,payment_reference,request_token'])
            ->orderBy('start_date')
            ->get();

        foreach ($tenancies as $tenancy) {
            $this->syncSchedule($tenancy);
        }

        return $tenancies
            ->map(function (Tenancy $tenancy) {
                $charge = $this->currentChargeForTenancy($tenancy);
                if ($charge) {
                    $charge->setRelation('tenancy', $tenancy);
                }

                return $charge;
            })
            ->filter()
            ->values();
    }

    public function currentChargeForTenancy(Tenancy $tenancy): ?RentCharge
    {
        $pending = RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->where('status', RentCharge::STATUS_PENDING)
            ->orderBy('due_date')
            ->first();

        if ($pending) {
            return $pending;
        }

        return RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->orderByDesc('due_date')
            ->first();
    }

    /**
     * @return Collection<int, RentCharge>
     */
    public function scheduleForTenancy(Tenancy $tenancy): Collection
    {
        $this->syncSchedule($tenancy);

        return RentCharge::query()
            ->where('tenancy_id', $tenancy->id)
            ->orderBy('due_date')
            ->get();
    }

    public function markPaid(RentCharge $charge): RentCharge
    {
        if ($charge->isPaid()) {
            return $charge;
        }

        $charge->status = RentCharge::STATUS_PAID;
        $charge->paid_at = now();
        $charge->save();

        return $charge->fresh();
    }

    public function markUnpaid(RentCharge $charge): RentCharge
    {
        $charge->status = RentCharge::STATUS_PENDING;
        $charge->paid_at = null;
        $charge->save();

        return $charge->fresh();
    }

    /**
     * @return list<Carbon>
     */
    private function dueDatesBetween(Carbon $start, Carbon $end, int $dueDay): array
    {
        if ($end->lt($start)) {
            return [];
        }

        $dates = [];
        $cursor = $start->copy()->startOfMonth();

        while ($cursor->lte($end->copy()->endOfMonth())) {
            $day = min($dueDay, $cursor->daysInMonth);
            $due = $cursor->copy()->day($day)->startOfDay();

            if ($due->gte($start) && $due->lte($end)) {
                $dates[] = $due;
            }

            $cursor->addMonth()->startOfMonth();
        }

        return $dates;
    }
}

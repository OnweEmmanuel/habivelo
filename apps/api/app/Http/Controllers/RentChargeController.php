<?php

namespace App\Http\Controllers;

use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Services\RentChargeService;
use App\Services\TenancyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RentChargeController extends Controller
{
    public function __construct(
        private readonly RentChargeService $charges,
        private readonly TenancyService $tenancies,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->tenancies->completeExpired();

        $rows = $this->charges->currentChargesForActiveTenancies($request->user());

        return response()->json([
            'charges' => $rows->map(fn (RentCharge $charge) => $this->serialize($charge, withTenancy: true))->values(),
        ]);
    }

    public function schedule(Request $request, Tenancy $tenancy): JsonResponse
    {
        $this->tenancies->completeExpired();
        $this->tenancies->assertOwnedTenancy($request->user(), $tenancy);
        $tenancy->load(['property:id,name,address', 'tenant:id,name,email,phone']);

        $schedule = $this->charges->scheduleForTenancy($tenancy);

        return response()->json([
            'tenancy' => [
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
                    'phone' => $tenancy->tenant->phone,
                ] : null,
            ],
            'charges' => $schedule->map(fn (RentCharge $charge) => $this->serialize($charge))->values(),
            'summary' => [
                'total' => $schedule->count(),
                'paid' => $schedule->where('status', RentCharge::STATUS_PAID)->count(),
                'pending' => $schedule->where('status', RentCharge::STATUS_PENDING)->count(),
                'expected_total' => (float) $schedule->sum('amount'),
                'collected_total' => (float) $schedule->where('status', RentCharge::STATUS_PAID)->sum('amount'),
            ],
        ]);
    }

    public function markPaid(Request $request, RentCharge $rentCharge): JsonResponse
    {
        $rentCharge->loadMissing('tenancy.property');
        $this->tenancies->assertOwnedTenancy($request->user(), $rentCharge->tenancy);

        $charge = $this->charges->markPaid($rentCharge);
        $charge->load(['tenancy.property:id,name,address', 'tenancy.tenant:id,name,email,payment_reference,request_token']);

        return response()->json(['charge' => $this->serialize($charge, withTenancy: true)]);
    }

    public function markUnpaid(Request $request, RentCharge $rentCharge): JsonResponse
    {
        $rentCharge->loadMissing('tenancy.property');
        $this->tenancies->assertOwnedTenancy($request->user(), $rentCharge->tenancy);

        $charge = $this->charges->markUnpaid($rentCharge);
        $charge->load(['tenancy.property:id,name,address', 'tenancy.tenant:id,name,email,payment_reference,request_token']);

        return response()->json(['charge' => $this->serialize($charge, withTenancy: true)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(RentCharge $charge, bool $withTenancy = false): array
    {
        $payload = [
            'id' => $charge->id,
            'tenancy_id' => $charge->tenancy_id,
            'due_date' => $charge->due_date?->toDateString(),
            'amount' => (float) $charge->amount,
            'status' => $charge->status,
            'display_status' => $charge->displayStatus(),
            'paid_at' => $charge->paid_at?->toIso8601String(),
        ];

        if ($withTenancy && $charge->relationLoaded('tenancy') && $charge->tenancy) {
            $tenancy = $charge->tenancy;
            $payload['tenancy'] = [
                'id' => $tenancy->id,
                'status' => $tenancy->status,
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
                    // Lets the landlord copy a ready-made reminder that includes it.
                    'payment_reference' => $tenancy->tenant->payment_reference,
                    'request_url' => $tenancy->tenant->request_token ? $tenancy->tenant->requestUrl() : null,
                ] : null,
            ];
        }

        return $payload;
    }
}

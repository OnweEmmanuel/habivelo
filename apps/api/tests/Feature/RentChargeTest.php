<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;
use App\Services\RentChargeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RentChargeTest extends TestCase
{
    use RefreshDatabase;

    public function test_creating_tenancy_generates_charges_and_list_shows_current_only(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create(['user_id' => $user->id, 'name' => 'Compound']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Ada', 'email' => 'tenant@example.com']);

        $start = now()->startOfMonth()->toDateString();
        $end = now()->startOfMonth()->addMonths(5)->endOfMonth()->toDateString();

        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 250000,
            'rent_due_day' => 25,
            'start_date' => $start,
            'end_date' => $end,
        ])->assertCreated();

        $tenancy = Tenancy::query()->firstOrFail();
        $this->assertGreaterThan(1, RentCharge::query()->where('tenancy_id', $tenancy->id)->count());

        $list = $this->getJson('/api/rent-charges')->assertOk();
        $list->assertJsonCount(1, 'charges');
        $list->assertJsonPath('charges.0.tenancy_id', $tenancy->id);
        $list->assertJsonPath('charges.0.amount', 250000);
        $list->assertJsonPath('charges.0.tenancy.tenant.payment_reference', $tenant->fresh()->payment_reference);
        $this->assertNotEmpty($list->json('charges.0.tenancy.tenant.payment_reference'));
        $list->assertJsonPath('charges.0.tenancy.tenant.request_url', $tenant->fresh()->requestUrl());
        $this->assertContains($list->json('charges.0.display_status'), ['upcoming', 'due', 'overdue', 'paid']);
    }

    public function test_schedule_returns_full_breakdown_and_mark_paid_works(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create(['user_id' => $user->id, 'name' => 'Unit']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Bola', 'email' => 'tenant@example.com']);

        $start = now()->toDateString();
        $end = now()->addMonths(3)->toDateString();

        $create = $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 100000,
            'rent_due_day' => (int) now()->format('j') > 28 ? 28 : (int) now()->format('j'),
            'start_date' => $start,
            'end_date' => $end,
        ])->assertCreated();

        $tenancyId = $create->json('tenancy.id');
        $schedule = $this->getJson("/api/tenancies/{$tenancyId}/rent-charges")->assertOk();
        $this->assertGreaterThan(0, $schedule->json('summary.total'));

        $chargeId = $schedule->json('charges.0.id');
        $this->postJson("/api/rent-charges/{$chargeId}/pay")
            ->assertOk()
            ->assertJsonPath('charge.status', 'paid')
            ->assertJsonPath('charge.display_status', 'paid');

        $this->postJson("/api/rent-charges/{$chargeId}/unpay")
            ->assertOk()
            ->assertJsonPath('charge.status', 'pending');
    }

    public function test_ending_tenancy_cancels_future_pending_charges(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create(['user_id' => $user->id, 'name' => 'House']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Chidi', 'email' => 'tenant@example.com']);

        $create = $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 150000,
            'rent_due_day' => 5,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addYear()->toDateString(),
        ])->assertCreated();

        $tenancyId = $create->json('tenancy.id');
        $before = RentCharge::query()->where('tenancy_id', $tenancyId)->where('status', 'pending')->count();
        $this->assertGreaterThan(1, $before);

        $this->postJson("/api/tenancies/{$tenancyId}/end")->assertOk();

        $futurePending = RentCharge::query()
            ->where('tenancy_id', $tenancyId)
            ->where('status', 'pending')
            ->whereDate('due_date', '>', now()->toDateString())
            ->count();

        $this->assertSame(0, $futurePending);
    }

    public function test_empty_schedule_does_not_delete_in_window_pending_charges(): void
    {
        $user = User::factory()->create();
        $property = Property::create(['user_id' => $user->id, 'name' => 'Short Stay']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Kemi', 'email' => 'kemi@example.com']);

        // Mid-month start with an earlier due day and a short term → no due dates in window.
        $tenancy = Tenancy::create([
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 100000,
            'rent_due_day' => 5,
            'start_date' => '2026-10-15',
            'end_date' => '2026-10-20',
            'status' => Tenancy::STATUS_ACTIVE,
        ]);

        $inWindow = RentCharge::create([
            'tenancy_id' => $tenancy->id,
            'due_date' => '2026-10-18',
            'amount' => 100000,
            'status' => RentCharge::STATUS_PENDING,
        ]);
        $outOfWindow = RentCharge::create([
            'tenancy_id' => $tenancy->id,
            'due_date' => '2026-11-05',
            'amount' => 100000,
            'status' => RentCharge::STATUS_PENDING,
        ]);

        app(RentChargeService::class)->syncSchedule($tenancy);

        $this->assertDatabaseHas('rent_charges', ['id' => $inWindow->id]);
        $this->assertDatabaseMissing('rent_charges', ['id' => $outOfWindow->id]);
    }
}

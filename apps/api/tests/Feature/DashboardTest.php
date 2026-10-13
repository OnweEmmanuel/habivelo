<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\RentCharge;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_reflects_rent_charges_for_the_month(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create(['user_id' => $user->id, 'name' => 'Flat A']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Ada', 'email' => 'tenant@example.com']);

        $dueDay = min(25, now()->daysInMonth);

        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 300000,
            'rent_due_day' => $dueDay,
            'start_date' => now()->startOfMonth()->toDateString(),
            'end_date' => now()->addMonths(6)->toDateString(),
        ])->assertCreated();

        $thisMonthCharge = RentCharge::query()
            ->whereDate('due_date', '>=', now()->startOfMonth())
            ->whereDate('due_date', '<=', now()->endOfMonth())
            ->first();

        $this->assertNotNull($thisMonthCharge);

        $dashboard = $this->getJson('/api/dashboard')->assertOk();

        $dashboard
            ->assertJsonPath('property_count', 1)
            ->assertJsonPath('tenant_count', 1)
            ->assertJsonPath('setup.has_active_tenancy', true)
            ->assertJsonPath('setup.has_rent', true)
            ->assertJsonPath('expected', 300000)
            ->assertJsonPath('collected', 0)
            ->assertJsonPath('outstanding', 300000)
            ->assertJsonPath('expected_count', 1)
            ->assertJsonPath('collection.percent', 0)
            ->assertJsonPath('collection.expected', 300000)
            ->assertJsonPath('collection.collected', 0)
            ->assertJsonPath('show_history', true);

        $series = $dashboard->json('series');
        $this->assertIsArray($series);
        $this->assertNotEmpty($series);
        $this->assertSame(now()->format('Y-m'), $series[0]['month']);
        $this->assertCount(1, $series);

        $this->postJson("/api/rent-charges/{$thisMonthCharge->id}/pay")->assertOk();

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('collected', 300000)
            ->assertJsonPath('outstanding', 0)
            ->assertJsonPath('collected_count', 1)
            ->assertJsonPath('collection.percent', 100)
            ->assertJsonPath('collection.status_mix.paid.amount', 300000)
            ->assertJsonPath('collection.status_mix.outstanding.amount', 0);
    }
}

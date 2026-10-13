<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PortfolioTest extends TestCase
{
    use RefreshDatabase;

    public function test_free_plan_limits_properties_tenants_and_tenancies(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/properties', [
            'name' => 'Flat 1',
            'address' => 'Lagos',
        ])->assertCreated();

        $this->postJson('/api/properties', [
            'name' => 'Flat 2',
        ])->assertForbidden()->assertJson([
            'upgrade_required' => true,
        ]);

        for ($i = 1; $i <= 3; $i++) {
            $this->postJson('/api/tenants', [
                'name' => "Tenant {$i}",
            ])->assertCreated();
        }

        $this->postJson('/api/tenants', [
            'name' => 'Tenant 4',
        ])->assertForbidden()->assertJson([
            'upgrade_required' => true,
        ]);

        $propertyId = Property::query()->where('user_id', $user->id)->value('id');
        $tenantIds = Tenant::query()->where('user_id', $user->id)->pluck('id')->all();

        foreach ($tenantIds as $index => $tenantId) {
            $this->postJson('/api/tenancies', [
                'property_id' => $propertyId,
                'tenant_id' => $tenantId,
                'rent_amount' => 100000 + ($index * 1000),
                'rent_due_day' => 5,
                'start_date' => now()->toDateString(),
                'end_date' => now()->addYear()->toDateString(),
            ])->assertCreated();
        }

        $extraTenant = Tenant::create([
            'user_id' => User::factory()->pro()->create()->id,
            'name' => 'Should not matter',
        ]);

        // Free user already at 3 active tenancies — blocked even with another owned tenant if we had one.
        // Create a 4th tenant as pro then switch... instead verify count gate via a fresh free user path:
        $this->assertSame(3, Tenancy::query()->where('status', Tenancy::STATUS_ACTIVE)->count());

        // Upgrade path: pro can exceed — but for free, creating another tenancy needs another free tenant.
        // Force a 4th tenancy attempt by temporarily using a tenant without active agreement on a second property is N/A.
        // Mark one completed and ensure can add again is tested via renew; here assert 4th concurrent fails
        // by creating a tenant as the same user after bumping limit wouldn't work — use direct service bypass:
        // Upgrade user briefly not needed: create 4th tenant on pro user property... simplify:
        $user->plan = 'pro';
        $user->save();
        $fourth = Tenant::create(['user_id' => $user->id, 'name' => 'Tenant 4']);
        $user->plan = 'free';
        $user->save();

        $this->postJson('/api/tenancies', [
            'property_id' => $propertyId,
            'tenant_id' => $fourth->id,
            'rent_amount' => 120000,
            'rent_due_day' => 5,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addYear()->toDateString(),
        ])->assertForbidden()->assertJson([
            'upgrade_required' => true,
        ]);

        $this->assertNotNull($extraTenant->id);
    }

    public function test_multiple_tenants_can_share_one_property(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create([
            'user_id' => $user->id,
            'name' => 'Compound',
        ]);
        $tenantA = Tenant::create(['user_id' => $user->id, 'name' => 'A']);
        $tenantB = Tenant::create(['user_id' => $user->id, 'name' => 'B']);

        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenantA->id,
            'rent_amount' => 200000,
            'rent_due_day' => 1,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addMonths(6)->toDateString(),
        ])->assertCreated();

        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenantB->id,
            'rent_amount' => 250000,
            'rent_due_day' => 1,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addMonths(6)->toDateString(),
        ])->assertCreated();

        $this->getJson('/api/properties')
            ->assertOk()
            ->assertJsonPath('properties.0.active_tenancies_count', 2);
    }

    public function test_tenancy_renew_completes_previous_agreement(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create([
            'user_id' => $user->id,
            'name' => 'Garden Cottage',
            'address' => 'Abuja',
        ]);
        $tenant = Tenant::create([
            'user_id' => $user->id,
            'name' => 'Ada Okafor',
            'email' => 'ada@example.com',
        ]);

        $create = $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 850000,
            'rent_due_day' => 5,
            'start_date' => now()->toDateString(),
            'end_date' => now()->addMonths(6)->toDateString(),
        ]);

        $create->assertCreated()->assertJsonPath('tenancy.status', 'active');
        $tenancyId = $create->json('tenancy.id');

        $renew = $this->postJson("/api/tenancies/{$tenancyId}/renew", [
            'duration_months' => 6,
            'rent_amount' => 900000,
        ]);

        $renew->assertCreated()->assertJsonPath('tenancy.rent_amount', 900000);
        $this->assertSame(Tenancy::STATUS_COMPLETED, Tenancy::find($tenancyId)?->status);
        $this->assertSame(1, Tenancy::query()->where('status', Tenancy::STATUS_ACTIVE)->count());
    }

    public function test_cannot_link_another_users_property(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();

        $property = Property::create([
            'user_id' => $owner->id,
            'name' => 'Owned',
        ]);
        $tenant = Tenant::create([
            'user_id' => $intruder->id,
            'name' => 'Intruder Tenant',
        ]);

        Sanctum::actingAs($intruder);

        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 1000,
            'rent_due_day' => 1,
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
        ])->assertUnprocessable();
    }

    public function test_dashboard_reflects_property_counts(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        Property::create([
            'user_id' => $user->id,
            'name' => 'Unit A',
        ]);

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('empty', false)
            ->assertJsonPath('property_count', 1)
            ->assertJsonPath('setup.has_properties', true);
    }
}

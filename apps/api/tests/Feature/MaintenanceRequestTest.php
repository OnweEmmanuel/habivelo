<?php

namespace Tests\Feature;

use App\Models\MaintenanceRequest;
use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MaintenanceRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_landlord_can_create_and_manage_maintenance_requests(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $property = Property::create(['user_id' => $user->id, 'name' => 'Flat A']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Ada', 'email' => 'tenant@example.com']);

        $create = $this->postJson('/api/maintenance-requests', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'title' => 'Leaking tap',
            'description' => 'Kitchen sink drip',
            'priority' => 'high',
        ])->assertCreated();

        $create
            ->assertJsonPath('request.title', 'Leaking tap')
            ->assertJsonPath('request.source', 'landlord')
            ->assertJsonPath('request.status', 'queued');

        $id = $create->json('request.id');

        $this->getJson('/api/maintenance-requests')
            ->assertOk()
            ->assertJsonPath('open_count', 1)
            ->assertJsonPath('requests.0.id', $id);

        $this->patchJson("/api/maintenance-requests/{$id}", [
            'status' => 'in_progress',
        ])
            ->assertOk()
            ->assertJsonPath('request.status', 'in_progress');

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('open_repairs', 1)
            ->assertJsonPath('attention.repairs.0.title', 'Leaking tap');
    }

    public function test_tenant_can_submit_request_via_public_token(): void
    {
        $user = User::factory()->create();
        $property = Property::create(['user_id' => $user->id, 'name' => 'Garden Cottage']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Bola', 'email' => 'bola@example.com']);

        Sanctum::actingAs($user);
        $this->postJson('/api/tenancies', [
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 200000,
            'rent_due_day' => 5,
            'start_date' => now()->toDateString(),
            'duration_months' => 12,
        ])->assertCreated();

        $token = $tenant->fresh()->request_token;
        $this->assertNotEmpty($token);

        $this->getJson("/api/public/maintenance/{$token}")
            ->assertOk()
            ->assertJsonPath('can_submit', true)
            ->assertJsonPath('tenant.name', 'Bola')
            ->assertJsonPath('property.name', 'Garden Cottage');

        $this->postJson("/api/public/maintenance/{$token}", [
            'title' => 'Gate motor stuck',
            'description' => 'Won’t open in the morning',
            'priority' => 'medium',
        ])
            ->assertCreated()
            ->assertJsonPath('request.status', 'queued');

        $this->assertDatabaseHas('maintenance_requests', [
            'title' => 'Gate motor stuck',
            'source' => MaintenanceRequest::SOURCE_TENANT,
            'tenant_id' => $tenant->id,
            'property_id' => $property->id,
        ]);
    }

    public function test_public_page_lists_only_this_tenants_recent_requests(): void
    {
        $user = User::factory()->create();
        $property = Property::create(['user_id' => $user->id, 'name' => 'Garden Cottage']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Bola', 'email' => 'bola@example.com']);
        $neighbour = Tenant::create(['user_id' => $user->id, 'name' => 'Kemi', 'email' => 'kemi@example.com']);

        foreach (range(1, 6) as $i) {
            $row = MaintenanceRequest::create([
                'property_id' => $property->id,
                'tenant_id' => $tenant->id,
                'title' => "Issue {$i}",
                'priority' => MaintenanceRequest::PRIORITY_MEDIUM,
                'status' => MaintenanceRequest::STATUS_QUEUED,
                'source' => MaintenanceRequest::SOURCE_TENANT,
            ]);
            // Distinct timestamps so "newest first" is well defined.
            $row->forceFill(['created_at' => now()->subDays(10 - $i)])->save();
        }
        MaintenanceRequest::create([
            'property_id' => $property->id,
            'tenant_id' => $neighbour->id,
            'title' => 'Neighbour issue',
            'priority' => MaintenanceRequest::PRIORITY_LOW,
            'status' => MaintenanceRequest::STATUS_QUEUED,
            'source' => MaintenanceRequest::SOURCE_TENANT,
        ]);

        $response = $this->getJson('/api/public/maintenance/'.$tenant->request_token)->assertOk();

        $response->assertJsonCount(5, 'recent_requests')
            ->assertJsonPath('recent_requests.0.title', 'Issue 6')
            ->assertJsonPath('recent_requests.0.status', 'queued');
        $this->assertNotContains('Neighbour issue', array_column($response->json('recent_requests'), 'title'));
    }

    public function test_public_submit_requires_active_tenancy(): void
    {
        $user = User::factory()->create();
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Chidi', 'email' => 'tenant@example.com']);

        $this->postJson('/api/public/maintenance/'.$tenant->request_token, [
            'title' => 'Broken window',
        ])->assertStatus(422);
    }

    public function test_public_submit_rejects_expired_active_tenancy(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-10-14'));

        $user = User::factory()->create();
        $property = Property::create(['user_id' => $user->id, 'name' => 'Old Flat']);
        $tenant = Tenant::create(['user_id' => $user->id, 'name' => 'Dayo', 'email' => 'dayo@example.com']);

        Tenancy::create([
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 150000,
            'rent_due_day' => 5,
            'start_date' => '2026-01-01',
            'end_date' => '2026-10-13',
            'status' => Tenancy::STATUS_ACTIVE,
        ]);

        $token = $tenant->request_token;

        $this->getJson("/api/public/maintenance/{$token}")
            ->assertOk()
            ->assertJsonPath('can_submit', false);

        $this->postJson("/api/public/maintenance/{$token}", [
            'title' => 'After expiry',
        ])->assertStatus(422);

        $this->assertDatabaseHas('tenancies', [
            'tenant_id' => $tenant->id,
            'status' => Tenancy::STATUS_COMPLETED,
        ]);

        Carbon::setTestNow();
    }
}

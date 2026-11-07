<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\PlanLimits;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PlanTiersTest extends TestCase
{
    use RefreshDatabase;

    public function test_pro_allows_five_properties_then_stops(): void
    {
        Sanctum::actingAs(User::factory()->create(['plan' => PlanLimits::PRO]));

        for ($i = 1; $i <= 5; $i++) {
            $this->postJson('/api/properties', ['name' => "Block {$i}"])->assertCreated();
        }

        $this->postJson('/api/properties', ['name' => 'Block 6'])
            ->assertForbidden()
            ->assertJson(['upgrade_required' => true])
            ->assertJsonPath('message', fn (string $message) => str_contains($message, 'Portfolio'));
    }

    public function test_pro_has_no_tenant_limit(): void
    {
        Sanctum::actingAs(User::factory()->create(['plan' => PlanLimits::PRO]));

        for ($i = 1; $i <= 6; $i++) {
            $this->postJson('/api/tenants', [
                'name' => "Tenant {$i}",
                'email' => "tenant{$i}@example.com",
            ])->assertCreated();
        }

        $this->getJson('/api/tenants')
            ->assertOk()
            ->assertJsonPath('limits.max_tenants', null)
            ->assertJsonPath('limits.can_add', true);
    }

    public function test_portfolio_has_no_property_limit(): void
    {
        Sanctum::actingAs(User::factory()->create(['plan' => PlanLimits::PORTFOLIO]));

        for ($i = 1; $i <= 7; $i++) {
            $this->postJson('/api/properties', ['name' => "Block {$i}"])->assertCreated();
        }

        $this->getJson('/api/properties')
            ->assertOk()
            ->assertJsonPath('limits.max_properties', null)
            ->assertJsonPath('limits.plan', 'portfolio');
    }

    public function test_unknown_plan_falls_back_to_free(): void
    {
        $user = User::factory()->create(['plan' => 'enterprise-trial']);

        $this->assertSame(PlanLimits::FREE, PlanLimits::planKey($user));
        $this->assertSame(1, PlanLimits::maxProperties($user));
        $this->assertFalse(PlanLimits::isPro($user));
    }

    public function test_account_reports_plan_label_limits_and_features(): void
    {
        Sanctum::actingAs(User::factory()->create(['plan' => PlanLimits::PRO]));

        $this->getJson('/api/account')
            ->assertOk()
            ->assertJsonPath('plan.key', 'pro')
            ->assertJsonPath('plan.label', 'Pro')
            ->assertJsonPath('plan.limits.properties', 5)
            ->assertJsonPath('plan.limits.tenants', null)
            ->assertJsonPath('reminders.whatsapp_included', true);
    }

    public function test_free_keeps_email_reminders_but_not_whatsapp(): void
    {
        $user = User::factory()->create();

        $this->assertTrue(PlanLimits::hasFeature($user, 'email_reminders'));
        $this->assertFalse(PlanLimits::hasFeature($user, 'whatsapp_reminders'));
        $this->assertFalse(PlanLimits::hasFeature($user, 'import'));
    }
}

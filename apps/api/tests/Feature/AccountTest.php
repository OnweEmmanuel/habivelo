<?php

namespace Tests\Feature;

use App\Models\Property;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_account_shows_profile_plan_and_usage(): void
    {
        $user = User::factory()->create([
            'name' => 'Ada Landlord',
            'email' => 'ada@example.com',
            'plan' => 'free',
        ]);
        Sanctum::actingAs($user);

        Property::create(['user_id' => $user->id, 'name' => 'Flat A']);

        $this->getJson('/api/account')
            ->assertOk()
            ->assertJsonPath('user.name', 'Ada Landlord')
            ->assertJsonPath('user.email', 'ada@example.com')
            ->assertJsonPath('role', 'landlord')
            ->assertJsonPath('role_label', 'Landlord')
            ->assertJsonPath('plan.key', 'free')
            ->assertJsonPath('plan.label', 'Free')
            ->assertJsonPath('plan.is_pro', false)
            ->assertJsonPath('stats.property_count', 1)
            ->assertJsonPath('plan.usage.properties', 1)
            ->assertJsonPath('plan.limits.properties', 1);
    }

    public function test_account_name_can_be_updated_but_email_is_not_accepted(): void
    {
        $user = User::factory()->create([
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ]);
        Sanctum::actingAs($user);

        $this->patchJson('/api/account', [
            'name' => 'Ada Okonkwo',
            'email' => 'hacker@example.com',
        ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Ada Okonkwo')
            ->assertJsonPath('user.email', 'ada@example.com')
            ->assertJsonPath('message', 'Profile updated.');

        $this->assertSame('ada@example.com', $user->fresh()->email);
        $this->assertSame('Ada Okonkwo', $user->fresh()->name);
    }

    public function test_password_can_be_changed_with_current_password(): void
    {
        $user = User::factory()->create([
            'password' => 'SecurePass1',
        ]);
        Sanctum::actingAs($user);

        $this->patchJson('/api/account/password', [
            'current_password' => 'wrong-password',
            'password' => 'NewSecure1',
            'password_confirmation' => 'NewSecure1',
        ])->assertStatus(422);

        $this->patchJson('/api/account/password', [
            'current_password' => 'SecurePass1',
            'password' => 'NewSecure1',
            'password_confirmation' => 'NewSecure1',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Password updated.');

        $this->assertTrue(Hash::check('NewSecure1', $user->fresh()->password));
    }

    public function test_password_change_revokes_existing_sanctum_tokens(): void
    {
        $user = User::factory()->create([
            'password' => 'SecurePass1',
        ]);

        $currentToken = $user->createToken('habivelo-web')->plainTextToken;
        $otherToken = $user->createToken('other-device')->plainTextToken;

        $this->withToken($currentToken)
            ->patchJson('/api/account/password', [
                'current_password' => 'SecurePass1',
                'password' => 'NewSecure1',
                'password_confirmation' => 'NewSecure1',
            ])
            ->assertOk();

        $this->assertSame(0, $user->tokens()->count());

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();

        $this->withToken($currentToken)->getJson('/api/user')->assertUnauthorized();
        $this->withToken($otherToken)->getJson('/api/user')->assertUnauthorized();
    }

    public function test_payment_details_and_reminder_preferences_can_be_updated(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/account')
            ->assertOk()
            ->assertJsonPath('reminders.email_rent_reminders', true)
            ->assertJsonPath('reminders.whatsapp_rent_reminders_available', false)
            ->assertJsonPath('payment.bank_name', null);

        $this->patchJson('/api/account/payment', [
            'bank_name' => 'Access Bank',
            'account_name' => 'Ada Landlord',
            'account_number' => '9876543210',
            'payment_note' => 'Use rent reference',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Payment details updated.')
            ->assertJsonPath('payment.bank_name', 'Access Bank')
            ->assertJsonPath('payment.account_number', '9876543210');

        $this->patchJson('/api/account/reminders', [
            'email_rent_reminders' => false,
        ])
            ->assertOk()
            ->assertJsonPath('reminders.email_rent_reminders', false);

        $this->assertFalse((bool) $user->fresh()->email_rent_reminders);
        $this->assertSame('Access Bank', $user->fresh()->bank_name);
    }
}

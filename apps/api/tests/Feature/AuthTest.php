<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_hashes_password_and_requires_email_verification(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/register', [
            'name' => 'Ada Landlord',
            'email' => 'ada@example.com',
            'password' => 'SecurePass1',
            'password_confirmation' => 'SecurePass1',
        ]);

        $response->assertCreated()->assertJson([
            'verification_required' => true,
            'email' => 'ada@example.com',
        ])->assertJsonMissingPath('token');

        $user = User::query()->where('email', 'ada@example.com')->first();

        $this->assertNotNull($user);
        $this->assertNotSame('SecurePass1', $user->password);
        $this->assertTrue(password_verify('SecurePass1', $user->password));
        $this->assertNull($user->email_verified_at);
        $this->assertSame('NGN', $user->preferred_currency);

        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_login_is_blocked_until_email_is_verified(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'pending@example.com',
            'password' => 'SecurePass1',
        ]);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'SecurePass1',
        ])->assertForbidden()->assertJson([
            'email_verification_required' => true,
        ]);
    }

    public function test_verified_user_can_login_and_access_dashboard(): void
    {
        $user = User::factory()->create([
            'email' => 'ready@example.com',
            'password' => 'SecurePass1',
        ]);

        $login = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'SecurePass1',
        ]);

        $login->assertOk()->assertJsonPath('user.email', 'ready@example.com');
        $token = $login->json('token');
        $this->assertIsString($token);

        $this->withToken($token)
            ->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('empty', true)
            ->assertJsonPath('property_count', 0);
    }

    public function test_signed_verification_link_marks_email_verified(): void
    {
        $user = User::factory()->unverified()->create();

        $url = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            [
                'id' => $user->id,
                'hash' => sha1($user->email),
            ],
        );

        $this->assertStringStartsWith('http://localhost:8000/api/email/verify/', $url);

        $this->get($url)->assertRedirect('http://localhost:4200/login?verified=1');

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_verification_link_uses_app_url_even_when_request_host_is_internal(): void
    {
        Notification::fake();

        $this->withServerVariables([
            'HTTP_HOST' => 'api:8000',
            'SERVER_NAME' => 'api',
            'SERVER_PORT' => '8000',
        ])->postJson('/api/register', [
            'name' => 'Proxy User',
            'email' => 'proxy@example.com',
            'password' => 'SecurePass1',
            'password_confirmation' => 'SecurePass1',
        ])->assertCreated();

        $user = User::query()->where('email', 'proxy@example.com')->firstOrFail();

        Notification::assertSentTo($user, VerifyEmail::class, function (VerifyEmail $notification) use ($user) {
            $url = $notification->toMail($user)->actionUrl;

            return str_starts_with($url, 'http://localhost:8000/api/email/verify/')
                && ! str_contains($url, 'api:8000');
        });
    }

    public function test_protected_api_routes_require_a_valid_token(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
        $this->getJson('/api/properties')->assertUnauthorized();
        $this->withToken('not-a-real-token')->getJson('/api/user')->assertUnauthorized();
    }

    public function test_weak_password_is_rejected(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Weak User',
            'email' => 'weak@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertUnprocessable();
    }
}

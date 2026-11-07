<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    private function requestCode(User $user): string
    {
        $this->postJson('/api/password/code', ['email' => $user->email])->assertOk();

        $sent = null;
        Mail::assertSent(PasswordResetCodeMail::class, function (PasswordResetCodeMail $mail) use (&$sent) {
            $sent = $mail->code;

            return true;
        });

        return (string) $sent;
    }

    private function wrongCode(string $code): string
    {
        return $code === '000000' ? '111111' : '000000';
    }

    public function test_sends_a_six_digit_code_to_an_existing_account(): void
    {
        Mail::fake();
        $user = User::factory()->create(['email' => 'ada@example.com']);

        $code = $this->requestCode($user);

        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        Mail::assertSent(PasswordResetCodeMail::class, fn ($mail) => $mail->hasTo('ada@example.com'));
        $stored = DB::table('password_reset_codes')->where('user_id', $user->id)->first();
        $this->assertNotNull($stored);
        $this->assertNotSame($code, $stored->code_hash);
    }

    public function test_unknown_email_gets_the_same_answer_and_no_mail(): void
    {
        Mail::fake();

        $this->postJson('/api/password/code', ['email' => 'nobody@example.com'])
            ->assertOk()
            ->assertJsonPath('message', 'If an account uses that email, we sent it a 6-digit code.');

        Mail::assertNothingSent();
    }

    public function test_a_second_request_within_a_minute_does_not_send_another_code(): void
    {
        Mail::fake();
        $user = User::factory()->create();

        $this->postJson('/api/password/code', ['email' => $user->email])->assertOk();
        $this->postJson('/api/password/code', ['email' => $user->email])->assertOk();
        Mail::assertSentCount(1);

        $this->travel(61)->seconds();
        $this->postJson('/api/password/code', ['email' => $user->email])->assertOk();
        Mail::assertSentCount(2);
    }

    public function test_verify_accepts_the_right_code_and_rejects_a_wrong_one(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->requestCode($user);

        $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $this->wrongCode($code)])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'That code is incorrect or has expired.');

        $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $code])
            ->assertOk();
    }

    public function test_reset_changes_the_password_signs_out_old_sessions_and_uses_up_the_code(): void
    {
        Mail::fake();
        $user = User::factory()->create(['password' => 'OldPassword1']);
        $user->createToken('old-session');
        $code = $this->requestCode($user);

        $this->postJson('/api/password/reset', [
            'email' => $user->email,
            'code' => $code,
            'password' => 'NewPassword2',
            'password_confirmation' => 'NewPassword2',
        ])->assertOk();

        $user->refresh();
        $this->assertTrue(password_verify('NewPassword2', $user->password));
        $this->assertSame(0, $user->tokens()->count());
        $this->assertDatabaseMissing('password_reset_codes', ['user_id' => $user->id]);

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'NewPassword2'])
            ->assertOk()
            ->assertJsonStructure(['token']);

        // The same code cannot be used twice.
        $this->postJson('/api/password/reset', [
            'email' => $user->email,
            'code' => $code,
            'password' => 'Another3Pass',
            'password_confirmation' => 'Another3Pass',
        ])->assertUnprocessable();
    }

    public function test_reset_also_verifies_an_unverified_email(): void
    {
        Mail::fake();
        $user = User::factory()->unverified()->create();
        $code = $this->requestCode($user);

        $this->postJson('/api/password/reset', [
            'email' => $user->email,
            'code' => $code,
            'password' => 'NewPassword2',
            'password_confirmation' => 'NewPassword2',
        ])->assertOk();

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_reset_enforces_the_password_rules(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->requestCode($user);

        $this->postJson('/api/password/reset', [
            'email' => $user->email,
            'code' => $code,
            'password' => 'weak',
            'password_confirmation' => 'weak',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_too_many_wrong_codes_lock_the_code(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->requestCode($user);
        $wrong = $this->wrongCode($code);

        for ($i = 0; $i < 4; $i++) {
            $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $wrong])
                ->assertUnprocessable();
        }
        $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $wrong])
            ->assertUnprocessable()
            ->assertJsonPath('code_locked', true);

        // Even the right code no longer works; a new one must be requested.
        $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $code])
            ->assertUnprocessable();
    }

    public function test_expired_codes_are_rejected(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $code = $this->requestCode($user);

        $this->travel(16)->minutes();

        $this->postJson('/api/password/verify', ['email' => $user->email, 'code' => $code])
            ->assertUnprocessable();
    }
}

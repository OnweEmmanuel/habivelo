<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Contracts\Notifications\Dispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

/**
 * When the mail provider is down or blocked (e.g. a host that blocks SMTP), requests must
 * still succeed instead of hanging into a 502.
 */
class MailOutageTest extends TestCase
{
    use RefreshDatabase;

    private function breakNotifications(): void
    {
        $this->mock(Dispatcher::class)
            ->shouldReceive('send')
            ->andThrow(new RuntimeException('mail provider unreachable'));
    }

    public function test_signup_still_creates_the_account_when_the_verification_email_fails(): void
    {
        $this->breakNotifications();

        $this->postJson('/api/register', [
            'name' => 'Ada Okafor',
            'email' => 'ada@example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])
            ->assertCreated()
            ->assertJsonPath('verification_email_sent', false)
            ->assertJsonPath('email', 'ada@example.com');

        $this->assertDatabaseHas('users', ['email' => 'ada@example.com']);
    }

    public function test_signup_reports_the_email_as_sent_when_mail_works(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Ada Okafor',
            'email' => 'ada@example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
        ])
            ->assertCreated()
            ->assertJsonPath('verification_email_sent', true);
    }

    public function test_resend_verification_gives_its_usual_reply_when_mail_fails(): void
    {
        User::factory()->unverified()->create(['email' => 'ada@example.com']);
        $this->breakNotifications();

        $this->postJson('/api/email/resend', ['email' => 'ada@example.com'])
            ->assertOk()
            ->assertJsonPath('message', 'If that email needs verification, a new link has been sent.');
    }

    public function test_reset_code_gives_the_same_reply_and_keeps_no_code_when_mail_fails(): void
    {
        $user = User::factory()->create(['email' => 'ada@example.com']);
        Mail::shouldReceive('to')->andThrow(new RuntimeException('mail provider unreachable'));

        $this->postJson('/api/password/code', ['email' => 'ada@example.com'])
            ->assertOk()
            ->assertJsonPath('message', 'If an account uses that email, we sent it a 6-digit code.');

        // No unsent code left behind, so the 60-second cooldown doesn't block a retry.
        $this->assertSame(0, DB::table('password_reset_codes')->where('user_id', $user->id)->count());
    }
}

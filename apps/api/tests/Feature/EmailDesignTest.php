<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The app sends its own verification and reset-code emails instead of Laravel defaults. */
class EmailDesignTest extends TestCase
{
    use RefreshDatabase;

    public function test_verification_email_links_to_the_signed_url(): void
    {
        $user = User::factory()->unverified()->create(['name' => 'Ada Okafor']);

        $mail = (new VerifyEmail)->toMail($user);
        $html = (string) $mail->render();

        $this->assertSame('Verify your email for Habivelo', $mail->subject);
        $this->assertStringContainsString('Verify my email', $html);
        $this->assertStringContainsString('Hi Ada Okafor', $html);
        $this->assertStringContainsString('/api/email/verify/'.$user->id.'/', $html);
    }

    public function test_reset_code_email_contains_the_code_and_expiry(): void
    {
        $user = User::factory()->create(['name' => 'Ada Okafor']);
        $mail = new PasswordResetCodeMail($user, '482913', 15);
        $html = $mail->render();

        $mail->assertHasSubject('482913 is your Habivelo reset code');
        $this->assertSame(6, substr_count($html, 'class="code-digit"'));
        $this->assertStringContainsString('15 minutes', $html);
    }
}

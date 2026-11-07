<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The emails use the Habivelo theme and our own copy, not Laravel's stock templates. */
class EmailDesignTest extends TestCase
{
    use RefreshDatabase;

    public function test_verification_email_is_branded_and_links_to_the_signed_url(): void
    {
        $user = User::factory()->unverified()->create(['name' => 'Ada Okafor']);

        $mail = (new VerifyEmail)->toMail($user);
        $html = (string) $mail->render();

        $this->assertSame('Verify your email for Habivelo', $mail->subject);
        $this->assertStringContainsString('Verify my email', $html);
        $this->assertStringContainsString('Hi Ada Okafor', $html);
        $this->assertStringContainsString('/api/email/verify/'.$user->id.'/', $html);
        $this->assertStringContainsString('#ef233c', strtolower($html));
        $this->assertStringNotContainsString('Verify Email Address', $html);
    }

    public function test_reset_code_email_shows_each_digit_and_puts_the_code_in_the_subject(): void
    {
        $user = User::factory()->create(['name' => 'Ada Okafor']);
        $mail = new PasswordResetCodeMail($user, '482913', 15);
        $html = $mail->render();

        $mail->assertHasSubject('482913 is your Habivelo reset code');
        $this->assertSame(6, substr_count($html, 'class="code-digit"'));
        $this->assertStringContainsString('15 minutes', $html);
        $this->assertStringContainsString('HABIVELO', $html);
    }
}

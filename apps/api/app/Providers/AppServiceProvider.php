<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    private const VERIFY_LINK_MINUTES = 60;

    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Angular's Docker proxy hits the API as http://api:8000. Without this,
        // signed email links are generated with that internal host and break in the browser.
        URL::forceRootUrl(rtrim((string) config('app.url'), '/'));

        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        VerifyEmail::createUrlUsing(function (object $notifiable): string {
            return URL::temporarySignedRoute(
                'verification.verify',
                now()->addMinutes(self::VERIFY_LINK_MINUTES),
                [
                    'id' => $notifiable->getKey(),
                    'hash' => sha1($notifiable->getEmailForVerification()),
                ],
            );
        });

        // Branded verification email instead of Laravel's stock one.
        VerifyEmail::toMailUsing(function (object $notifiable, string $url): MailMessage {
            return (new MailMessage)
                ->subject('Verify your email for Habivelo')
                // Sets actionUrl for anything reading the link off the message; the view renders its own button.
                ->action('Verify my email', $url)
                ->markdown('mail.verify-email', [
                    'name' => $notifiable->name,
                    'url' => $url,
                    'expiresInMinutes' => self::VERIFY_LINK_MINUTES,
                ]);
        });
    }
}

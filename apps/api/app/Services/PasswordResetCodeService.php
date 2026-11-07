<?php

namespace App\Services;

use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Issues and checks the 6-digit codes used to reset a forgotten password.
 *
 * Codes are stored hashed, expire after a few minutes, and lock after a handful of wrong
 * guesses so they cannot be brute forced.
 */
final class PasswordResetCodeService
{
    public const CODE_LENGTH = 6;

    public const TTL_MINUTES = 15;

    public const MAX_ATTEMPTS = 5;

    /** Minimum gap between two codes for the same account. */
    public const RESEND_COOLDOWN_SECONDS = 60;

    public const VALID = 'valid';

    public const INVALID = 'invalid';

    public const LOCKED = 'locked';

    /**
     * Send a fresh code unless one was sent moments ago. Returns false during the cooldown.
     */
    public function issue(User $user): bool
    {
        $existing = $this->record($user);
        if ($existing && Carbon::parse($existing->updated_at)->gt(now()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
            return false;
        }

        $code = str_pad((string) random_int(0, 999_999), self::CODE_LENGTH, '0', STR_PAD_LEFT);

        DB::table('password_reset_codes')->updateOrInsert(
            ['user_id' => $user->id],
            [
                'code_hash' => Hash::make($code),
                'attempts' => 0,
                'expires_at' => now()->addMinutes(self::TTL_MINUTES),
                'created_at' => $existing->created_at ?? now(),
                'updated_at' => now(),
            ],
        );

        try {
            Mail::to($user->email)->send(new PasswordResetCodeMail($user, $code, self::TTL_MINUTES));
        } catch (Throwable $exception) {
            // Drop the unsent code so the cooldown doesn't block an immediate retry. The caller
            // still gives its usual reply, so a mail outage never reveals which emails have accounts.
            DB::table('password_reset_codes')->where('user_id', $user->id)->delete();
            report($exception);

            return false;
        }

        return true;
    }

    /**
     * Check a code. Every wrong guess counts; too many wrong guesses discard the code.
     *
     * @return self::VALID|self::INVALID|self::LOCKED
     */
    public function check(User $user, string $code): string
    {
        $record = $this->record($user);

        if (! $record || Carbon::parse($record->expires_at)->isPast()) {
            return self::INVALID;
        }

        if ($record->attempts >= self::MAX_ATTEMPTS) {
            $this->clear($user);

            return self::LOCKED;
        }

        if (Hash::check($code, $record->code_hash)) {
            return self::VALID;
        }

        $attempts = $record->attempts + 1;
        if ($attempts >= self::MAX_ATTEMPTS) {
            $this->clear($user);

            return self::LOCKED;
        }

        DB::table('password_reset_codes')->where('user_id', $user->id)->update([
            'attempts' => $attempts,
            'updated_at' => $record->updated_at,
        ]);

        return self::INVALID;
    }

    public function clear(User $user): void
    {
        DB::table('password_reset_codes')->where('user_id', $user->id)->delete();
    }

    private function record(User $user): ?object
    {
        return DB::table('password_reset_codes')->where('user_id', $user->id)->first();
    }
}

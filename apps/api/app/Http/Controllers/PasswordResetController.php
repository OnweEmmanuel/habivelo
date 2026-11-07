<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\PasswordResetCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;

/**
 * Forgotten password flow, all on one page in the web app:
 * request a code by email, confirm the code, then set a new password with that code.
 */
class PasswordResetController extends Controller
{
    public function __construct(private readonly PasswordResetCodeService $codes) {}

    public function send(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::query()->where('email', $validated['email'])->first();
        if ($user) {
            $this->codes->issue($user);
        }

        // Same answer whether or not the account exists, so emails cannot be probed.
        return response()->json([
            'message' => 'If an account uses that email, we sent it a 6-digit code.',
            'expires_in_minutes' => PasswordResetCodeService::TTL_MINUTES,
            'resend_after_seconds' => PasswordResetCodeService::RESEND_COOLDOWN_SECONDS,
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate($this->codeRules());

        $result = $this->checkCode($validated['email'], $validated['code']);
        if ($result !== null) {
            return $result;
        }

        return response()->json(['message' => 'Code confirmed. Choose a new password.']);
    }

    public function reset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            ...$this->codeRules(),
            'password' => ['required', 'string', 'confirmed', Password::min(8)->letters()->mixedCase()->numbers()],
        ]);

        $result = $this->checkCode($validated['email'], $validated['code']);
        if ($result !== null) {
            return $result;
        }

        $user = User::query()->where('email', $validated['email'])->firstOrFail();
        $user->password = $validated['password'];
        // Receiving the code proves they own the inbox.
        if (! $user->hasVerifiedEmail()) {
            $user->email_verified_at = now();
        }
        $user->save();

        $this->codes->clear($user);
        // Sign out every existing session; whoever knew the old password is locked out.
        $user->tokens()->delete();

        return response()->json(['message' => 'Password updated.']);
    }

    /**
     * @return array<string, list<string>>
     */
    private function codeRules(): array
    {
        return [
            'email' => ['required', 'email'],
            'code' => ['required', 'string', 'digits:'.PasswordResetCodeService::CODE_LENGTH],
        ];
    }

    /** Null when the code is good, otherwise the error response to return. */
    private function checkCode(string $email, string $code): ?JsonResponse
    {
        $user = User::query()->where('email', $email)->first();
        $result = $user ? $this->codes->check($user, $code) : PasswordResetCodeService::INVALID;

        return match ($result) {
            PasswordResetCodeService::VALID => null,
            PasswordResetCodeService::LOCKED => response()->json([
                'message' => 'Too many wrong tries. Request a new code.',
                'code_locked' => true,
            ], 422),
            default => response()->json([
                'message' => 'That code is incorrect or has expired.',
            ], 422),
        };
    }
}

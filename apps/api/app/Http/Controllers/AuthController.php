<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\ExchangeRateService;
use App\Support\PlanLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)->letters()->mixedCase()->numbers()],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'preferred_currency' => 'NGN',
            'plan' => 'free',
        ]);

        // The account exists either way; a mail outage must not turn signup into an error.
        // The check-email page lets the user ask for the link again.
        $sent = rescue(function () use ($user) {
            $user->sendEmailVerificationNotification();

            return true;
        }, false);

        return response()->json([
            'message' => $sent
                ? 'Account created. Please check your email to verify your address before signing in.'
                : 'Account created, but we could not send the verification email just now. Use "Resend email" to try again.',
            'email' => $user->email,
            'verification_required' => true,
            'verification_email_sent' => $sent,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'The provided credentials are incorrect.',
            ], 401);
        }

        if (! $user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Please verify your email before signing in. Check your inbox for the verification link.',
                'email_verification_required' => true,
                'email' => $user->email,
            ], 403);
        }

        $token = $user->createToken('habivelo-web')->plainTextToken;

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $this->userPayload($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Signed out.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->userPayload($request->user()),
        ]);
    }

    public function updateCurrency(Request $request, ExchangeRateService $rates): JsonResponse
    {
        $validated = $request->validate([
            'currency' => [
                'required',
                'string',
                'size:3',
                'regex:/^[A-Za-z]{3}$/',
                Rule::in(array_keys($rates->getRates()['rates'])),
            ],
        ]);

        $user = $request->user();
        $user->preferred_currency = strtoupper($validated['currency']);
        $user->save();

        return response()->json([
            'user' => $this->userPayload($user->fresh()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'email_verified_at' => $user->email_verified_at,
            'preferred_currency' => $user->preferred_currency ?: 'NGN',
            'plan' => PlanLimits::planKey($user),
        ];
    }
}

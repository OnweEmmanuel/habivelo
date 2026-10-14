<?php

namespace App\Http\Controllers;

use App\Models\Property;
use App\Models\Tenant;
use App\Models\User;
use App\Support\PlanLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class AccountController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json($this->accountPayload($user));
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $user->name = $validated['name'];
        $user->save();

        return response()->json([
            'message' => 'Profile updated.',
            ...$this->accountPayload($user->fresh()),
        ]);
    }

    public function updatePayment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bank_name' => ['nullable', 'string', 'max:255'],
            'account_name' => ['nullable', 'string', 'max:255'],
            'account_number' => ['nullable', 'string', 'max:64'],
            'payment_note' => ['nullable', 'string', 'max:500'],
        ]);

        $user = $request->user();
        $user->fill([
            'bank_name' => $this->nullableTrim($validated['bank_name'] ?? null),
            'account_name' => $this->nullableTrim($validated['account_name'] ?? null),
            'account_number' => $this->nullableTrim($validated['account_number'] ?? null),
            'payment_note' => $this->nullableTrim($validated['payment_note'] ?? null),
        ]);
        $user->save();

        return response()->json([
            'message' => 'Payment details updated.',
            ...$this->accountPayload($user->fresh()),
        ]);
    }

    public function updateReminders(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email_rent_reminders' => ['required', 'boolean'],
        ]);

        $user = $request->user();
        $user->email_rent_reminders = $validated['email_rent_reminders'];
        $user->save();

        return response()->json([
            'message' => 'Reminder preferences updated.',
            ...$this->accountPayload($user->fresh()),
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)->letters()->mixedCase()->numbers()],
        ]);

        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'Current password is incorrect.',
                'errors' => [
                    'current_password' => ['Current password is incorrect.'],
                ],
            ], 422);
        }

        $user->password = $validated['password'];
        $user->save();

        // Invalidate every device session after a password change.
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Password updated.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function accountPayload(User $user): array
    {
        $propertyCount = Property::query()->where('user_id', $user->id)->count();
        $tenantCount = Tenant::query()->where('user_id', $user->id)->count();
        $activeTenancyCount = PlanLimits::activeTenancyCount($user);
        $plan = $user->plan ?: 'free';
        $isPro = PlanLimits::isPro($user);

        return [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'email_verified_at' => $user->email_verified_at,
                'preferred_currency' => $user->preferred_currency ?: 'NGN',
                'plan' => $plan,
            ],
            'role' => 'landlord',
            'role_label' => 'Landlord',
            'stats' => [
                'property_count' => $propertyCount,
                'tenant_count' => $tenantCount,
                'active_tenancy_count' => $activeTenancyCount,
            ],
            'plan' => [
                'key' => $plan,
                'label' => $isPro ? 'Pro' : 'Free',
                'is_pro' => $isPro,
                'limits' => [
                    'properties' => $isPro ? null : PlanLimits::FREE_PROPERTY_LIMIT,
                    'tenants' => $isPro ? null : PlanLimits::FREE_TENANT_LIMIT,
                    'tenancies' => $isPro ? null : PlanLimits::FREE_TENANCY_LIMIT,
                ],
                'usage' => [
                    'properties' => $propertyCount,
                    'tenants' => $tenantCount,
                    'tenancies' => $activeTenancyCount,
                ],
            ],
            'payment' => [
                'bank_name' => $user->bank_name,
                'account_name' => $user->account_name,
                'account_number' => $user->account_number,
                'payment_note' => $user->payment_note,
            ],
            'reminders' => [
                'email_rent_reminders' => (bool) ($user->email_rent_reminders ?? true),
                'whatsapp_rent_reminders_available' => false,
            ],
        ];
    }

    private function nullableTrim(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}

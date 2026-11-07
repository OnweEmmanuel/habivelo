<?php

namespace App\Support;

use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;

/**
 * Plans and what each one allows. `null` means no limit.
 *
 * Free: 1 property, 3 tenants, 3 active agreements, email reminders.
 * Pro: up to 5 properties, any number of tenants and agreements, adds WhatsApp and import.
 * Portfolio: no limits, plus everything in Pro.
 *
 * Paid plans can't be bought yet (payments come later), so users only reach them if set manually.
 */
final class PlanLimits
{
    public const FREE = 'free';

    public const PRO = 'pro';

    public const PORTFOLIO = 'portfolio';

    public const PLANS = [
        self::FREE => [
            'label' => 'Free',
            'properties' => 1,
            'tenants' => 3,
            'tenancies' => 3,
            'features' => ['email_reminders'],
        ],
        self::PRO => [
            'label' => 'Pro',
            'properties' => 5,
            'tenants' => null,
            'tenancies' => null,
            'features' => ['email_reminders', 'whatsapp_reminders', 'import'],
        ],
        self::PORTFOLIO => [
            'label' => 'Portfolio',
            'properties' => null,
            'tenants' => null,
            'tenancies' => null,
            'features' => ['email_reminders', 'whatsapp_reminders', 'import', 'team', 'exports', 'branding'],
        ],
    ];

    /** Kept for existing callers and tests. */
    public const FREE_PROPERTY_LIMIT = 1;

    public const FREE_TENANT_LIMIT = 3;

    public const FREE_TENANCY_LIMIT = 3;

    public static function planKey(User $user): string
    {
        $plan = $user->plan ?: self::FREE;

        return array_key_exists($plan, self::PLANS) ? $plan : self::FREE;
    }

    public static function label(User $user): string
    {
        return self::PLANS[self::planKey($user)]['label'];
    }

    /** True on any paid plan. */
    public static function isPro(User $user): bool
    {
        return self::planKey($user) !== self::FREE;
    }

    public static function hasFeature(User $user, string $feature): bool
    {
        return in_array($feature, self::PLANS[self::planKey($user)]['features'], true);
    }

    /**
     * @return array{properties: int|null, tenants: int|null, tenancies: int|null}
     */
    public static function limits(User $user): array
    {
        $plan = self::PLANS[self::planKey($user)];

        return [
            'properties' => $plan['properties'],
            'tenants' => $plan['tenants'],
            'tenancies' => $plan['tenancies'],
        ];
    }

    public static function maxProperties(User $user): ?int
    {
        return self::limits($user)['properties'];
    }

    public static function maxTenants(User $user): ?int
    {
        return self::limits($user)['tenants'];
    }

    public static function maxTenancies(User $user): ?int
    {
        return self::limits($user)['tenancies'];
    }

    public static function canAddProperty(User $user): bool
    {
        $max = self::maxProperties($user);

        return $max === null || Property::query()->where('user_id', $user->id)->count() < $max;
    }

    public static function canAddTenant(User $user): bool
    {
        $max = self::maxTenants($user);

        return $max === null || Tenant::query()->where('user_id', $user->id)->count() < $max;
    }

    public static function canAddTenancy(User $user): bool
    {
        $max = self::maxTenancies($user);

        return $max === null || self::activeTenancyCount($user) < $max;
    }

    public static function activeTenancyCount(User $user): int
    {
        return Tenancy::query()
            ->where('status', Tenancy::STATUS_ACTIVE)
            ->whereHas('property', fn ($q) => $q->where('user_id', $user->id))
            ->count();
    }

    /**
     * @return array{message: string, upgrade_required: true}
     */
    public static function propertyLimitPayload(?User $user = null): array
    {
        $plan = $user ? self::planKey($user) : self::FREE;
        $message = $plan === self::PRO
            ? 'Pro includes up to 5 properties. Portfolio, coming soon, removes the limit.'
            : 'The Free plan includes 1 property. Pro, coming soon, allows up to 5.';

        return ['message' => $message, 'upgrade_required' => true];
    }

    /**
     * @return array{message: string, upgrade_required: true}
     */
    public static function tenantLimitPayload(): array
    {
        return [
            'message' => 'The Free plan includes up to 3 tenants. Pro, coming soon, removes the limit.',
            'upgrade_required' => true,
        ];
    }

    /**
     * @return array{message: string, upgrade_required: true}
     */
    public static function tenancyLimitPayload(): array
    {
        return [
            'message' => 'The Free plan includes up to 3 active agreements. Pro, coming soon, removes the limit.',
            'upgrade_required' => true,
        ];
    }
}

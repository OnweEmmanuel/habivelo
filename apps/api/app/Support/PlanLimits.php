<?php

namespace App\Support;

use App\Models\Property;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;

final class PlanLimits
{
    public const FREE_PROPERTY_LIMIT = 1;

    public const FREE_TENANT_LIMIT = 3;

    public const FREE_TENANCY_LIMIT = 3;

    public static function isPro(User $user): bool
    {
        return ($user->plan ?? 'free') === 'pro';
    }

    public static function canAddProperty(User $user): bool
    {
        if (self::isPro($user)) {
            return true;
        }

        return Property::query()->where('user_id', $user->id)->count() < self::FREE_PROPERTY_LIMIT;
    }

    public static function canAddTenant(User $user): bool
    {
        if (self::isPro($user)) {
            return true;
        }

        return Tenant::query()->where('user_id', $user->id)->count() < self::FREE_TENANT_LIMIT;
    }

    public static function canAddTenancy(User $user): bool
    {
        if (self::isPro($user)) {
            return true;
        }

        return self::activeTenancyCount($user) < self::FREE_TENANCY_LIMIT;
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
    public static function propertyLimitPayload(): array
    {
        return [
            'message' => 'The Free plan includes 1 property. Upgrade to Pro for more.',
            'upgrade_required' => true,
        ];
    }

    /**
     * @return array{message: string, upgrade_required: true}
     */
    public static function tenantLimitPayload(): array
    {
        return [
            'message' => 'The Free plan includes up to 3 tenants. Upgrade to Pro for more.',
            'upgrade_required' => true,
        ];
    }

    /**
     * @return array{message: string, upgrade_required: true}
     */
    public static function tenancyLimitPayload(): array
    {
        return [
            'message' => 'The Free plan includes up to 3 active tenancy agreements. Upgrade to Pro for more.',
            'upgrade_required' => true,
        ];
    }
}

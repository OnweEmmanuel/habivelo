<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Tenant extends Model
{
    /** Domain used when backfilling blank emails for the NOT NULL constraint. */
    public const PLACEHOLDER_EMAIL_DOMAIN = 'incomplete.habivelo.local';

    protected $fillable = [
        'user_id',
        'name',
        'email',
        'phone',
        'request_token',
        'payment_reference',
    ];

    protected static function booted(): void
    {
        static::creating(function (Tenant $tenant): void {
            if (empty($tenant->request_token)) {
                $tenant->request_token = Str::random(48);
            }

            if (empty($tenant->payment_reference)) {
                $tenant->payment_reference = static::generatePaymentReference();
            }
        });
    }

    public static function generatePaymentReference(): string
    {
        do {
            $reference = 'HV'.strtoupper(Str::random(8));
        } while (static::query()->where('payment_reference', $reference)->exists());

        return $reference;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function tenancies(): HasMany
    {
        return $this->hasMany(Tenancy::class);
    }

    public function maintenanceRequests(): HasMany
    {
        return $this->hasMany(MaintenanceRequest::class);
    }

    public function requestUrl(): string
    {
        $base = rtrim((string) config('app.frontend_url'), '/');

        return $base.'/report/'.$this->request_token;
    }

    public function hasDeliverableEmail(): bool
    {
        $email = trim((string) $this->email);

        if ($email === '') {
            return false;
        }

        return ! str_ends_with(strtolower($email), '@'.self::PLACEHOLDER_EMAIL_DOMAIN);
    }
}

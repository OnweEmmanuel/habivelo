<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RentCharge extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_PAID = 'paid';

    protected $fillable = [
        'tenancy_id',
        'due_date',
        'amount',
        'status',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date',
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    public function tenancy(): BelongsTo
    {
        return $this->belongsTo(Tenancy::class);
    }

    public function notificationDeliveries(): HasMany
    {
        return $this->hasMany(NotificationDelivery::class);
    }

    public function isPaid(): bool
    {
        return $this->status === self::STATUS_PAID;
    }

    public function displayStatus(?Carbon $today = null): string
    {
        if ($this->isPaid()) {
            return 'paid';
        }

        $today ??= Carbon::today();
        $due = $this->due_date->copy()->startOfDay();

        if ($due->lt($today)) {
            return 'overdue';
        }

        if ($due->equalTo($today)) {
            return 'due';
        }

        return 'upcoming';
    }
}

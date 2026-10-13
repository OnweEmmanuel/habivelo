<?php

namespace App\Console\Commands;

use App\Mail\RentDueReminderMail;
use App\Models\NotificationDelivery;
use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Support\LandlordPaymentDetails;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SendRentDueRemindersCommand extends Command
{
    protected $signature = 'habivelo:send-rent-due-reminders';

    protected $description = 'Email tenants for pending rent charges due today';

    public function handle(): int
    {
        $today = Carbon::now('Africa/Lagos')->toDateString();
        $sent = 0;
        $skipped = 0;

        $charges = RentCharge::query()
            ->where('status', RentCharge::STATUS_PENDING)
            ->whereDate('due_date', $today)
            ->whereDoesntHave(
                'notificationDeliveries',
                fn ($query) => $query
                    ->where('channel', NotificationDelivery::CHANNEL_MAIL)
                    ->where('type', NotificationDelivery::TYPE_RENT_DUE),
            )
            ->whereHas(
                'tenancy',
                fn ($query) => $query
                    ->where('status', Tenancy::STATUS_ACTIVE)
                    ->whereHas(
                        'tenant',
                        fn ($tenantQuery) => $tenantQuery
                            ->whereNotNull('email')
                            ->where('email', '!=', '')
                            ->whereHas(
                                'user',
                                fn ($userQuery) => $userQuery->where('email_rent_reminders', true),
                            ),
                    ),
            )
            ->with(['tenancy.tenant.user', 'tenancy.property'])
            ->orderBy('id')
            ->get();

        foreach ($charges as $charge) {
            $tenancy = $charge->tenancy;
            $tenant = $tenancy?->tenant;
            $landlord = $tenant?->user;
            $property = $tenancy?->property;

            if (! $tenancy || ! $tenant || ! $landlord || ! $property || ! $tenant->email) {
                $skipped++;

                continue;
            }

            try {
                Mail::to($tenant->email)->send(new RentDueReminderMail(
                    charge: $charge,
                    tenant: $tenant,
                    landlord: $landlord,
                    propertyName: $property->name,
                    paymentDetails: LandlordPaymentDetails::for($landlord),
                    maintenanceUrl: $tenant->requestUrl(),
                ));

                NotificationDelivery::query()->create([
                    'rent_charge_id' => $charge->id,
                    'channel' => NotificationDelivery::CHANNEL_MAIL,
                    'type' => NotificationDelivery::TYPE_RENT_DUE,
                    'sent_at' => now(),
                ]);

                $sent++;
            } catch (Throwable $exception) {
                report($exception);
                $this->error("Failed for charge #{$charge->id}: {$exception->getMessage()}");
                $skipped++;
            }
        }

        $this->info("Rent due reminders: sent {$sent}, skipped {$skipped}.");

        return self::SUCCESS;
    }
}

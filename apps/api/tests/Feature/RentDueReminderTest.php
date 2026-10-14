<?php

namespace Tests\Feature;

use App\Mail\RentDueReminderMail;
use App\Models\NotificationDelivery;
use App\Models\Property;
use App\Models\RentCharge;
use App\Models\Tenancy;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RentDueReminderTest extends TestCase
{
    use RefreshDatabase;

    public function test_tenant_email_is_required_and_payment_reference_is_generated(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/tenants', [
            'name' => 'Ada',
        ])->assertStatus(422);

        $response = $this->postJson('/api/tenants', [
            'name' => 'Ada',
            'email' => 'ada@example.com',
        ])->assertCreated();

        $reference = $response->json('tenant.payment_reference');
        $this->assertIsString($reference);
        $this->assertMatchesRegularExpression('/^HV[A-Z0-9]{8}$/', $reference);
        $this->assertDatabaseHas('tenants', [
            'email' => 'ada@example.com',
            'payment_reference' => $reference,
        ]);
    }

    public function test_sends_due_day_email_for_pending_active_charges_once(): void
    {
        Mail::fake();
        $this->fakeExchangeRates(['NGN' => 1, 'ZAR' => 0.0118]);
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        [$charge, $tenant] = $this->seedDueCharge([
            'email_rent_reminders' => true,
            'preferred_currency' => 'NGN',
            'bank_name' => 'GTBank',
            'account_name' => 'Ada Landlord',
            'account_number' => '1234567890',
        ]);

        Artisan::call('habivelo:send-rent-due-reminders');

        Mail::assertSent(RentDueReminderMail::class, function (RentDueReminderMail $mail) use ($tenant) {
            $html = $mail->render();

            return $mail->hasTo('bola@example.com')
                && $mail->tenant->is($tenant)
                && $mail->paymentDetails['bank_name'] === 'GTBank'
                && $mail->tenant->payment_reference === $tenant->payment_reference
                && str_contains($html, $tenant->payment_reference.' (your unique reference number)')
                && str_contains($html, 'Report a maintenance issue')
                && str_contains($html, $tenant->requestUrl())
                && str_contains($html, '₦250,000 NGN')
                && ! str_contains($html, 'via Habivelo');
        });

        $this->assertDatabaseHas('notification_deliveries', [
            'rent_charge_id' => $charge->id,
            'channel' => NotificationDelivery::CHANNEL_MAIL,
            'type' => NotificationDelivery::TYPE_RENT_DUE,
        ]);

        Mail::fake();
        Artisan::call('habivelo:send-rent-due-reminders');
        Mail::assertNothingSent();

        Carbon::setTestNow();
    }

    public function test_email_converts_amount_to_landlord_preferred_currency(): void
    {
        Mail::fake();
        $this->fakeExchangeRates(['NGN' => 1, 'ZAR' => 0.0118]);
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        $this->seedDueCharge([
            'email_rent_reminders' => true,
            'preferred_currency' => 'ZAR',
            'bank_name' => 'GTBank',
            'account_name' => 'Ada Landlord',
            'account_number' => '1234567890',
        ]);

        Artisan::call('habivelo:send-rent-due-reminders');

        Mail::assertSent(RentDueReminderMail::class, function (RentDueReminderMail $mail) {
            $html = $mail->render();

            // 250000 NGN * 0.0118 = 2950.00
            return str_contains($html, 'R2,950.00 ZAR')
                && ! str_contains($html, 'ZAR 250,000')
                && ! str_contains($html, '250000');
        });

        Carbon::setTestNow();
    }

    public function test_skips_when_email_reminders_disabled(): void
    {
        Mail::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        $this->seedDueCharge(['email_rent_reminders' => false]);

        Artisan::call('habivelo:send-rent-due-reminders');
        Mail::assertNothingSent();

        Carbon::setTestNow();
    }

    public function test_skips_placeholder_tenant_emails(): void
    {
        Mail::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        [$charge, $tenant] = $this->seedDueCharge(['email_rent_reminders' => true]);
        $tenant->update([
            'email' => 'tenant-'.$tenant->id.'@'.Tenant::PLACEHOLDER_EMAIL_DOMAIN,
        ]);
        unset($charge);

        Artisan::call('habivelo:send-rent-due-reminders');
        Mail::assertNothingSent();
        $this->assertDatabaseMissing('notification_deliveries', [
            'type' => NotificationDelivery::TYPE_RENT_DUE,
        ]);

        Carbon::setTestNow();
    }

    public function test_claim_before_send_prevents_duplicate_deliveries(): void
    {
        Mail::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        [$charge] = $this->seedDueCharge(['email_rent_reminders' => true]);

        NotificationDelivery::query()->create([
            'rent_charge_id' => $charge->id,
            'channel' => NotificationDelivery::CHANNEL_MAIL,
            'type' => NotificationDelivery::TYPE_RENT_DUE,
            'sent_at' => now(),
        ]);

        Artisan::call('habivelo:send-rent-due-reminders');
        Mail::assertNothingSent();
        $this->assertSame(1, NotificationDelivery::query()->where('rent_charge_id', $charge->id)->count());

        Carbon::setTestNow();
    }

    public function test_skips_paid_and_inactive_tenancy_charges(): void
    {
        Mail::fake();
        Carbon::setTestNow(Carbon::parse('2026-10-13 09:00:00', 'Africa/Lagos'));

        [$paidCharge] = $this->seedDueCharge(
            ['email_rent_reminders' => true],
            chargeStatus: RentCharge::STATUS_PAID,
        );
        unset($paidCharge);

        $user = User::factory()->create(['email_rent_reminders' => true]);
        $property = Property::create(['user_id' => $user->id, 'name' => 'Ended Flat']);
        $tenant = Tenant::create([
            'user_id' => $user->id,
            'name' => 'Ended Tenant',
            'email' => 'ended@example.com',
        ]);
        $tenancy = Tenancy::create([
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 100000,
            'rent_due_day' => 13,
            'start_date' => '2026-01-01',
            'end_date' => '2026-06-01',
            'status' => Tenancy::STATUS_COMPLETED,
        ]);
        RentCharge::create([
            'tenancy_id' => $tenancy->id,
            'due_date' => '2026-10-13',
            'amount' => 100000,
            'status' => RentCharge::STATUS_PENDING,
        ]);

        Artisan::call('habivelo:send-rent-due-reminders');
        Mail::assertNothingSent();

        Carbon::setTestNow();
    }

    /**
     * @param  array<string, float>  $rates
     */
    private function fakeExchangeRates(array $rates): void
    {
        Cache::flush();
        Http::fake([
            'open.er-api.com/*' => Http::response([
                'result' => 'success',
                'time_last_update_utc' => 'Tue, 13 Oct 2026 00:00:00 +0000',
                'rates' => $rates,
            ], 200),
        ]);
    }

    /**
     * @param  array<string, mixed>  $userAttrs
     * @return array{0: RentCharge, 1: Tenant}
     */
    private function seedDueCharge(array $userAttrs, string $chargeStatus = RentCharge::STATUS_PENDING): array
    {
        $user = User::factory()->create($userAttrs);
        $property = Property::create(['user_id' => $user->id, 'name' => 'Flat A']);
        $tenant = Tenant::create([
            'user_id' => $user->id,
            'name' => 'Bola Tenant',
            'email' => 'bola@example.com',
        ]);
        $tenancy = Tenancy::create([
            'property_id' => $property->id,
            'tenant_id' => $tenant->id,
            'rent_amount' => 250000,
            'rent_due_day' => 13,
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
            'status' => Tenancy::STATUS_ACTIVE,
        ]);
        $charge = RentCharge::create([
            'tenancy_id' => $tenancy->id,
            'due_date' => '2026-10-13',
            'amount' => 250000,
            'status' => $chargeStatus,
            'paid_at' => $chargeStatus === RentCharge::STATUS_PAID ? now() : null,
        ]);

        return [$charge, $tenant];
    }
}

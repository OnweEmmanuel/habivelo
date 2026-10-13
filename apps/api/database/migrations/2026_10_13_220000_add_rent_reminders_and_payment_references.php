<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('email_rent_reminders')->default(true)->after('plan');
            $table->string('bank_name')->nullable()->after('email_rent_reminders');
            $table->string('account_name')->nullable()->after('bank_name');
            $table->string('account_number', 64)->nullable()->after('account_name');
            $table->string('payment_note', 500)->nullable()->after('account_number');
        });

        Schema::table('tenants', function (Blueprint $table) {
            $table->string('payment_reference', 16)->nullable()->unique()->after('phone');
        });

        $tenants = DB::table('tenants')->select('id', 'email', 'payment_reference')->get();
        foreach ($tenants as $tenant) {
            $updates = [];

            if (empty($tenant->email)) {
                $updates['email'] = 'tenant-'.$tenant->id.'@incomplete.habivelo.local';
            }

            if (empty($tenant->payment_reference)) {
                $updates['payment_reference'] = $this->uniquePaymentReference();
            }

            if ($updates !== []) {
                DB::table('tenants')->where('id', $tenant->id)->update($updates);
            }
        }

        Schema::table('tenants', function (Blueprint $table) {
            $table->string('email')->nullable(false)->change();
            $table->string('payment_reference', 16)->nullable(false)->change();
        });

        Schema::create('notification_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rent_charge_id')->constrained('rent_charges')->cascadeOnDelete();
            $table->string('channel', 32);
            $table->string('type', 64);
            $table->timestamp('sent_at');
            $table->timestamps();

            $table->unique(['rent_charge_id', 'channel', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_deliveries');

        Schema::table('tenants', function (Blueprint $table) {
            $table->dropUnique(['payment_reference']);
            $table->dropColumn('payment_reference');
            $table->string('email')->nullable()->change();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'email_rent_reminders',
                'bank_name',
                'account_name',
                'account_number',
                'payment_note',
            ]);
        });
    }

    private function uniquePaymentReference(): string
    {
        do {
            $reference = 'HV'.strtoupper(Str::random(8));
        } while (DB::table('tenants')->where('payment_reference', $reference)->exists());

        return $reference;
    }
};

<?php

namespace Tests\Feature;

use App\Services\ExchangeRateService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CurrencyTest extends TestCase
{
    public function test_currency_rates_endpoint_returns_ngn_base_rates(): void
    {
        Http::fake([
            'open.er-api.com/*' => Http::response([
                'result' => 'success',
                'time_last_update_utc' => 'Tue, 13 Oct 2026 00:00:00 +0000',
                'rates' => [
                    'NGN' => 1,
                    'USD' => 0.00065,
                    'EUR' => 0.0006,
                    'GBP' => 0.0005,
                    'ZAR' => 0.012,
                    'GHS' => 0.01,
                    'KES' => 0.08,
                ],
            ], 200),
        ]);

        $this->getJson('/api/currency/rates')
            ->assertOk()
            ->assertJsonPath('base', ExchangeRateService::BASE_CURRENCY)
            ->assertJsonPath('rates.NGN', 1)
            ->assertJsonPath('source', 'open.er-api.com')
            ->assertJsonStructure([
                'base',
                'rates' => ['NGN', 'USD', 'EUR', 'GBP', 'ZAR', 'GHS', 'KES'],
                'currencies',
                'updated_at',
                'source',
            ]);
    }
}

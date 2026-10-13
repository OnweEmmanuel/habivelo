<?php

namespace Tests\Feature;

use App\Services\ExchangeRateService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CurrencyTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_currency_rates_endpoint_returns_full_ngn_base_catalog(): void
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
                    'CAD' => 0.0009,
                    'JPY' => 0.1,
                    'XOF' => 0.4,
                ],
            ], 200),
        ]);

        $response = $this->getJson('/api/currency/rates');

        $response->assertOk()
            ->assertJsonPath('base', ExchangeRateService::BASE_CURRENCY)
            ->assertJsonPath('rates.NGN', 1)
            ->assertJsonPath('rates.CAD', 0.0009)
            ->assertJsonPath('source', 'open.er-api.com')
            ->assertJsonStructure([
                'base',
                'rates',
                'currencies',
                'updated_at',
                'source',
            ]);

        $currencies = $response->json('currencies');
        $this->assertIsArray($currencies);
        $this->assertGreaterThanOrEqual(10, count($currencies));
        $this->assertSame('NGN', $currencies[0]['code']);
        $this->assertSame('Nigerian Naira', $currencies[0]['name']);
    }
}

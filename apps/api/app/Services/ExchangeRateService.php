<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ExchangeRateService
{
    public const BASE_CURRENCY = 'NGN';

    /** @var list<string> */
    public const SUPPORTED = ['NGN', 'USD', 'EUR', 'GBP', 'ZAR', 'GHS', 'KES'];

    /**
     * Approximate NGN-base fallbacks used only when the live API is unavailable.
     *
     * @var array<string, float>
     */
    private const FALLBACK_RATES = [
        'NGN' => 1.0,
        'USD' => 0.000645,
        'EUR' => 0.000595,
        'GBP' => 0.000505,
        'ZAR' => 0.0118,
        'GHS' => 0.0098,
        'KES' => 0.0835,
    ];

    /**
     * @return array{
     *     base: string,
     *     rates: array<string, float>,
     *     updated_at: string|null,
     *     source: string,
     *     currencies: list<array{code: string, symbol: string, name: string}>
     * }
     */
    public function getRates(): array
    {
        $payload = Cache::remember('exchange_rates.ngn', now()->addHours(6), function () {
            return $this->fetchLiveRates();
        });

        return [
            'base' => self::BASE_CURRENCY,
            'rates' => $payload['rates'],
            'updated_at' => $payload['updated_at'],
            'source' => $payload['source'],
            'currencies' => $this->currencyMeta(),
        ];
    }

    /**
     * @return array{rates: array<string, float>, updated_at: string|null, source: string}
     */
    private function fetchLiveRates(): array
    {
        $url = rtrim((string) config('services.exchange_rate.url'), '/').'/'.self::BASE_CURRENCY;

        try {
            $response = Http::timeout(8)
                ->acceptJson()
                ->get($url);

            if ($response->successful() && ($response->json('result') === 'success')) {
                $rawRates = $response->json('rates', []);
                $rates = ['NGN' => 1.0];

                foreach (self::SUPPORTED as $code) {
                    if ($code === 'NGN') {
                        continue;
                    }
                    if (isset($rawRates[$code]) && is_numeric($rawRates[$code])) {
                        $rates[$code] = (float) $rawRates[$code];
                    } else {
                        $rates[$code] = self::FALLBACK_RATES[$code];
                    }
                }

                return [
                    'rates' => $rates,
                    'updated_at' => $response->json('time_last_update_utc')
                        ?? now()->toIso8601String(),
                    'source' => 'open.er-api.com',
                ];
            }

            Log::warning('Exchange rate API returned an unexpected response.', [
                'status' => $response->status(),
            ]);
        } catch (\Throwable $e) {
            Log::warning('Exchange rate API request failed.', [
                'message' => $e->getMessage(),
            ]);
        }

        return [
            'rates' => self::FALLBACK_RATES,
            'updated_at' => null,
            'source' => 'fallback',
        ];
    }

    /**
     * @return list<array{code: string, symbol: string, name: string}>
     */
    private function currencyMeta(): array
    {
        return [
            ['code' => 'NGN', 'symbol' => '₦', 'name' => 'Nigerian Naira'],
            ['code' => 'USD', 'symbol' => '$', 'name' => 'US Dollar'],
            ['code' => 'EUR', 'symbol' => '€', 'name' => 'Euro'],
            ['code' => 'GBP', 'symbol' => '£', 'name' => 'British Pound'],
            ['code' => 'ZAR', 'symbol' => 'R', 'name' => 'South African Rand'],
            ['code' => 'GHS', 'symbol' => 'GH₵', 'name' => 'Ghanaian Cedi'],
            ['code' => 'KES', 'symbol' => 'KSh', 'name' => 'Kenyan Shilling'],
        ];
    }
}

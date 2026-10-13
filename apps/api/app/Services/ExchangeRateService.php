<?php

namespace App\Services;

use App\Support\CurrencyCatalog;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ExchangeRateService
{
    public const BASE_CURRENCY = 'NGN';

    private const CACHE_KEY = 'exchange_rates.ngn.v2';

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
        'CAD' => 0.00088,
        'AUD' => 0.00098,
        'CHF' => 0.00056,
        'JPY' => 0.096,
        'CNY' => 0.0046,
        'INR' => 0.054,
        'XOF' => 0.39,
        'EGP' => 0.031,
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
        $payload = Cache::remember(self::CACHE_KEY, now()->addHours(6), function () {
            return $this->fetchLiveRates();
        });

        return [
            'base' => self::BASE_CURRENCY,
            'rates' => $payload['rates'],
            'updated_at' => $payload['updated_at'],
            'source' => $payload['source'],
            'currencies' => $this->currencyMeta(array_keys($payload['rates'])),
        ];
    }

    public function isSupported(string $code): bool
    {
        $code = strtoupper($code);
        $rates = $this->getRates()['rates'];

        return array_key_exists($code, $rates);
    }

    public function convertFromNgn(float $amountNgn, string $currency): float
    {
        $currency = strtoupper($currency);
        $rates = $this->getRates()['rates'];
        $rate = $rates[$currency] ?? 1.0;

        return $amountNgn * $rate;
    }

    public function formatFromNgn(float $amountNgn, string $currency): string
    {
        $currency = strtoupper($currency ?: self::BASE_CURRENCY);
        if (! $this->isSupported($currency)) {
            $currency = self::BASE_CURRENCY;
        }

        $value = $this->convertFromNgn($amountNgn, $currency);
        $decimals = $currency === self::BASE_CURRENCY ? 0 : 2;
        $meta = CurrencyCatalog::meta($currency);

        return $meta['symbol'].number_format($value, $decimals).' '.$currency;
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

                foreach ($rawRates as $code => $value) {
                    if (! is_string($code) || ! preg_match('/^[A-Z]{3}$/', $code)) {
                        continue;
                    }
                    if (! is_numeric($value) || (float) $value <= 0) {
                        continue;
                    }
                    $rates[$code] = (float) $value;
                }

                $rates['NGN'] = 1.0;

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
     * @param  list<string>  $codes
     * @return list<array{code: string, symbol: string, name: string}>
     */
    private function currencyMeta(array $codes): array
    {
        $codes = array_values(array_unique(array_map('strtoupper', $codes)));

        usort($codes, function (string $a, string $b): int {
            if ($a === self::BASE_CURRENCY) {
                return -1;
            }
            if ($b === self::BASE_CURRENCY) {
                return 1;
            }

            return $a <=> $b;
        });

        return array_map(function (string $code): array {
            $meta = CurrencyCatalog::meta($code);

            return [
                'code' => $code,
                'symbol' => $meta['symbol'],
                'name' => $meta['name'],
            ];
        }, $codes);
    }
}

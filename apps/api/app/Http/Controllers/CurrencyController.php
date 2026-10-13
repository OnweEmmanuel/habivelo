<?php

namespace App\Http\Controllers;

use App\Services\ExchangeRateService;
use Illuminate\Http\JsonResponse;

class CurrencyController extends Controller
{
    public function __construct(private readonly ExchangeRateService $rates) {}

    public function rates(): JsonResponse
    {
        return response()->json($this->rates->getRates());
    }
}

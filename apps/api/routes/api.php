<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CurrencyController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\PropertyController;
use App\Http\Controllers\RentChargeController;
use App\Http\Controllers\TenancyController;
use App\Http\Controllers\TenantController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);
Route::get('/currency/rates', [CurrencyController::class, 'rates']);

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/email/resend', [EmailVerificationController::class, 'resend'])->middleware('throttle:6,1');

Route::get('/email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
    ->middleware(['signed', 'throttle:20,1'])
    ->name('verification.verify');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', [AuthController::class, 'me']);
    Route::patch('/user/currency', [AuthController::class, 'updateCurrency']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', DashboardController::class);

    Route::apiResource('properties', PropertyController::class);
    Route::apiResource('tenants', TenantController::class);

    Route::get('/tenancies', [TenancyController::class, 'index']);
    Route::post('/tenancies', [TenancyController::class, 'store']);
    Route::post('/tenancies/{tenancy}/renew', [TenancyController::class, 'renew']);
    Route::post('/tenancies/{tenancy}/end', [TenancyController::class, 'end']);
    Route::get('/tenancies/{tenancy}/rent-charges', [RentChargeController::class, 'schedule']);

    Route::get('/rent-charges', [RentChargeController::class, 'index']);
    Route::post('/rent-charges/{rentCharge}/pay', [RentChargeController::class, 'markPaid']);
    Route::post('/rent-charges/{rentCharge}/unpay', [RentChargeController::class, 'markUnpaid']);
});

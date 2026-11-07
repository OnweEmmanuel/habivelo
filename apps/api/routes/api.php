<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CurrencyController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\MaintenanceRequestController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\PropertyController;
use App\Http\Controllers\RentChargeController;
use App\Http\Controllers\SchedulerTriggerController;
use App\Http\Controllers\TenancyController;
use App\Http\Controllers\TenantController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);
Route::get('/currency/rates', [CurrencyController::class, 'rates']);

Route::post('/internal/scheduler/rent-reminders', [SchedulerTriggerController::class, 'rentReminders'])
    ->middleware('throttle:6,1');
Route::post('/internal/scheduler/run', [SchedulerTriggerController::class, 'scheduleRun'])
    ->middleware('throttle:30,1');

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/email/resend', [EmailVerificationController::class, 'resend'])->middleware('throttle:6,1');

Route::post('/password/code', [PasswordResetController::class, 'send'])->middleware('throttle:5,1');
Route::post('/password/verify', [PasswordResetController::class, 'verify'])->middleware('throttle:10,1');
Route::post('/password/reset', [PasswordResetController::class, 'reset'])->middleware('throttle:10,1');

Route::get('/email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
    ->middleware(['signed', 'throttle:20,1'])
    ->name('verification.verify');

Route::get('/public/maintenance/{token}', [MaintenanceRequestController::class, 'publicShow'])
    ->middleware('throttle:60,1');
Route::post('/public/maintenance/{token}', [MaintenanceRequestController::class, 'publicStore'])
    ->middleware('throttle:20,1');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', [AuthController::class, 'me']);
    Route::patch('/user/currency', [AuthController::class, 'updateCurrency']);
    Route::get('/account', [AccountController::class, 'show']);
    Route::patch('/account', [AccountController::class, 'update']);
    Route::patch('/account/payment', [AccountController::class, 'updatePayment']);
    Route::patch('/account/reminders', [AccountController::class, 'updateReminders']);
    Route::patch('/account/password', [AccountController::class, 'updatePassword']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', DashboardController::class);

    Route::apiResource('properties', PropertyController::class);
    Route::apiResource('tenants', TenantController::class);

    Route::get('/tenancies', [TenancyController::class, 'index']);
    Route::post('/tenancies', [TenancyController::class, 'store']);
    Route::patch('/tenancies/{tenancy}', [TenancyController::class, 'update']);
    Route::post('/tenancies/{tenancy}/renew', [TenancyController::class, 'renew']);
    Route::post('/tenancies/{tenancy}/end', [TenancyController::class, 'end']);
    Route::get('/tenancies/{tenancy}/rent-charges', [RentChargeController::class, 'schedule']);

    Route::get('/rent-charges', [RentChargeController::class, 'index']);
    Route::post('/rent-charges/{rentCharge}/pay', [RentChargeController::class, 'markPaid']);
    Route::post('/rent-charges/{rentCharge}/unpay', [RentChargeController::class, 'markUnpaid']);

    Route::get('/maintenance-requests', [MaintenanceRequestController::class, 'index']);
    Route::post('/maintenance-requests', [MaintenanceRequestController::class, 'store']);
    Route::patch('/maintenance-requests/{maintenanceRequest}', [MaintenanceRequestController::class, 'update']);
    Route::delete('/maintenance-requests/{maintenanceRequest}', [MaintenanceRequestController::class, 'destroy']);
});

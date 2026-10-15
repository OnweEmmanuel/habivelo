<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class SchedulerTriggerController extends Controller
{
    /**
     * Free hosting often cannot run a persistent scheduler. An external cron
     * service can POST here once daily. Existing notification_deliveries
     * dedupe still prevents duplicate rent reminder emails.
     */
    public function rentReminders(Request $request): JsonResponse
    {
        $this->assertAuthorized($request);

        Artisan::call('habivelo:send-rent-due-reminders');

        return response()->json([
            'status' => 'ok',
            'command' => 'habivelo:send-rent-due-reminders',
            'output' => trim(Artisan::output()),
        ]);
    }

    /**
     * Runs Laravel's schedule:run (respects dailyAt + timezone). Prefer an
     * external cron that hits this every 1–5 minutes when available; otherwise
     * use rentReminders() on a once-daily schedule around 07:00 UTC.
     */
    public function scheduleRun(Request $request): JsonResponse
    {
        $this->assertAuthorized($request);

        Artisan::call('schedule:run');

        return response()->json([
            'status' => 'ok',
            'command' => 'schedule:run',
            'output' => trim(Artisan::output()),
        ]);
    }

    private function assertAuthorized(Request $request): void
    {
        $expected = (string) config('app.cron_secret');

        // Misconfiguration or missing secret: pretend the route does not exist.
        if ($expected === '') {
            abort(404);
        }

        $provided = (string) $request->header('X-Cron-Secret', '');

        if ($provided === '' || ! hash_equals($expected, $provided)) {
            abort(404);
        }
    }
}

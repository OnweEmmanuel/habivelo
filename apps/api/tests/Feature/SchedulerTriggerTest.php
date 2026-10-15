<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SchedulerTriggerTest extends TestCase
{
    use RefreshDatabase;

    public function test_scheduler_endpoints_return_not_found_without_secret(): void
    {
        config(['app.cron_secret' => '']);

        $this->postJson('/api/internal/scheduler/rent-reminders')->assertNotFound();
        $this->postJson('/api/internal/scheduler/run')->assertNotFound();
    }

    public function test_scheduler_endpoints_return_not_found_with_wrong_secret(): void
    {
        config(['app.cron_secret' => 'expected-secret']);

        $this->postJson('/api/internal/scheduler/rent-reminders', [], [
            'X-Cron-Secret' => 'wrong',
        ])->assertNotFound();
    }

    public function test_rent_reminders_endpoint_runs_command_with_valid_secret(): void
    {
        config(['app.cron_secret' => 'expected-secret']);

        $this->postJson('/api/internal/scheduler/rent-reminders', [], [
            'X-Cron-Secret' => 'expected-secret',
        ])
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('command', 'habivelo:send-rent-due-reminders');
    }
}

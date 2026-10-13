<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * Landlord portfolio overview. Returns empty stats until properties exist.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $monthLabels = $this->lastSixMonthLabels();

        return response()->json([
            'greeting_name' => explode(' ', trim($user->name))[0] ?: $user->name,
            'currency' => $user->preferred_currency ?: 'NGN',
            'base_currency' => 'NGN',
            'property_count' => 0,
            'tenant_count' => 0,
            'open_repairs' => 0,
            'expected' => 0,
            'collected' => 0,
            'outstanding' => 0,
            'overdue' => 0,
            'overdue_count' => 0,
            'series' => collect($monthLabels)->map(fn (string $month) => [
                'month' => $month,
                'expected' => 0,
                'collected' => 0,
            ])->values(),
            'upcoming' => [],
            'empty' => true,
            'empty_cta' => [
                'title' => 'Add your first property',
                'body' => 'Properties are the anchor of Habivelo — tenants, rent records and maintenance all attach to them.',
                'action_label' => 'Add a property',
                'action_path' => '/app/properties',
            ],
        ]);
    }

    /**
     * @return list<string>
     */
    private function lastSixMonthLabels(): array
    {
        $labels = [];
        $cursor = now()->startOfMonth()->subMonths(5);

        for ($i = 0; $i < 6; $i++) {
            $labels[] = $cursor->copy()->addMonths($i)->format('Y-m');
        }

        return $labels;
    }
}

<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class LiveDashboardService
{
    public static function notify(string $reason = 'updated', ?int $eventId = null): void
    {
        $url = config('services.live_updates.url');

        if (! $url) {
            return;
        }

        $endpoint = rtrim($url, '/').'/internal/dashboard-update';
        $secret = (string) config('services.live_updates.secret');
        $payload = [
            'reason' => $reason,
            'event_id' => $eventId,
            'eventId' => $eventId, // casing for JS clients
            'timestamp' => now()->toIso8601String(),
        ];

        $dispatch = static function () use ($endpoint, $secret, $payload): void {
            try {
                $response = Http::connectTimeout(1)
                    ->timeout(2)
                    ->asJson()
                    ->withHeaders([
                        'X-Live-Secret' => $secret,
                    ])
                    ->post($endpoint, $payload);

                if (! $response->successful()) {
                    Log::warning('LiveDashboard notify failed', [
                        'endpoint' => $endpoint,
                        'status' => $response->status(),
                        'body' => $response->body(),
                    ]);
                }
            } catch (\Throwable $e) {
                Log::warning('LiveDashboard notify exception', [
                    'endpoint' => $endpoint,
                    'error' => $e->getMessage(),
                ]);
            }
        };

        // Run after the HTTP response is flushed so guest check-ins never block on the socket server.
        if (! app()->runningInConsole() && function_exists('defer')) {
            defer($dispatch)->always();

            return;
        }

        $dispatch();
    }
}

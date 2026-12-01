<?php

namespace App\Services;

use App\Models\ActivityLog;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

class ActivityLogger
{
    private static bool $suppressNextLogin = false;

    /** @var array<string, bool> */
    private static array $columnCache = [];

    /**
     * Suppress the next automatic Laravel Login event log (e.g., when passkey_login logs its own entry).
     */
    public static function suppressNextLoginEvent(): void
    {
        self::$suppressNextLogin = true;
    }

    /**
     * Consume and return whether the next automatic Login event log should be skipped.
     */
    public static function consumeSuppressLoginEvent(): bool
    {
        if (! self::$suppressNextLogin) {
            return false;
        }

        self::$suppressNextLogin = false;

        return true;
    }

    /**
     * Record an activity log entry safely without breaking the primary request if logging fails.
     *
     * @param  array<string, mixed>  $metadata
     */
    public static function log(
        string $action,
        ?string $description = null,
        ?string $targetType = null,
        ?int $targetId = null,
        ?int $userId = null,
        ?int $eventId = null,
        array $metadata = [],
        bool $captureIp = false,
    ): void {
        try {
            $payload = [
                'user_id' => $userId,
                'action' => $action,
                'target_type' => $targetType,
                'target_id' => $targetId,
                'description' => $description,
            ];

            if ($eventId !== null && self::hasColumn('event_id')) {
                $payload['event_id'] = $eventId;
            }

            if ($captureIp && self::hasColumn('ip_address')) {
                $payload['ip_address'] = request()?->ip();
            }

            if ($metadata !== [] && self::hasColumn('metadata')) {
                $payload['metadata'] = $metadata;
            }

            ActivityLog::query()->create($payload);
        } catch (Throwable $e) {
            Log::warning('Failed to write activity log entry.', [
                'action' => $action,
                'target_type' => $targetType,
                'target_id' => $targetId,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private static function hasColumn(string $column): bool
    {
        if (! array_key_exists($column, self::$columnCache)) {
            self::$columnCache[$column] = Schema::hasColumn('activity_logs', $column);
        }

        return self::$columnCache[$column];
    }
}

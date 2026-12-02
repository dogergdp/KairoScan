<?php

namespace App\Console\Commands;

use App\Models\Attendee;
use App\Models\Event;
use App\Services\ActivityLogger;
use Illuminate\Console\Command;

class AnonymizeFinishedEventAttendees extends Command
{
    protected $signature = 'attendees:anonymize-finished {--days= : Override retention days after an event finishes}';

    protected $description = 'Anonymize guest personal data for finished events past the retention window while preserving aggregate attendance metrics.';

    public function handle(): int
    {
        $days = $this->option('days') !== null
            ? max(0, (int) $this->option('days'))
            : max(1, (int) config('app.attendee_pii_retention_days', 30));

        $cutoff = now()->subDays($days);

        $finishedEventIds = Event::query()
            ->where('is_finished', true)
            ->where('updated_at', '<=', $cutoff)
            ->pluck('id');

        if ($finishedEventIds->isEmpty()) {
            $this->info('No finished events past the PII retention window.');

            return self::SUCCESS;
        }

        $anonymizedCount = 0;

        Attendee::query()
            ->whereIn('event_id', $finishedEventIds)
            ->where(function ($query) {
                $query->where('first_name', '!=', 'Anonymized')
                    ->orWhereNotNull('contact_number')
                    ->orWhereNotNull('email')
                    ->orWhereNotNull('birthdate')
                    ->orWhereNotNull('payment_remarks');
            })
            ->orderBy('id')
            ->chunkById(500, function ($attendees) use (&$anonymizedCount): void {
                foreach ($attendees as $attendee) {
                    $attendee->forceFill([
                        'first_name' => 'Anonymized',
                        'last_name' => 'Guest',
                        'contact_number' => null,
                        'email' => null,
                        'birthdate' => null,
                        'payment_remarks' => null,
                    ])->saveQuietly();

                    $anonymizedCount++;
                }
            });

        if ($anonymizedCount > 0) {
            ActivityLogger::log(
                action: 'anonymize_finished_attendees',
                description: sprintf(
                    'Anonymized personal data for %d guest record(s) from finished events older than %d day(s)',
                    $anonymizedCount,
                    $days,
                ),
                targetType: 'Attendee',
            );
        }

        $this->info("Anonymized {$anonymizedCount} guest record(s) across {$finishedEventIds->count()} finished event(s).");

        return self::SUCCESS;
    }
}

<?php

namespace App\Console\Commands;

use App\Models\Attendee;
use App\Models\Event;
use App\Services\LiveDashboardService;
use App\Services\TicketService;
use Illuminate\Console\Command;

class SimulateCheckIns extends Command
{
    protected $signature = 'demo:simulate-checkins
        {event : The ID of the event to simulate check-ins for}
        {--count=10 : Number of tickets to check in}
        {--delay=300 : Delay in milliseconds between check-ins (use 0 for an instant burst)}
        {--create : Auto-create temporary test tickets if there are not enough pending guests}
        {--reset : Revert all check-ins for this event back to pending}
        {--force : Allow running in production outside APP_DEMO_MODE}';

    protected $description = 'Simulate live check-ins (burst or staggered) to test the TV Live Room, Ball Bucket, and Dashboard counters.';

    public function handle(): int
    {
        if (app()->isProduction() && ! config('demo.enabled') && ! $this->option('force')) {
            $this->error('Refusing to simulate check-ins in production. Use --force if intentional.');

            return self::FAILURE;
        }

        $event = Event::query()->find((int) $this->argument('event'));
        if (! $event) {
            $this->error('Event not found.');

            return self::FAILURE;
        }

        if ($this->option('reset')) {
            $reverted = $event->attendees()
                ->where('is_attended', true)
                ->update([
                    'is_attended' => false,
                    'attended_time' => null,
                ]);

            LiveDashboardService::notify('attendance_confirmed', $event->id);
            $this->info("Reverted {$reverted} check-in(s) for \"{$event->name}\".");

            return self::SUCCESS;
        }

        $count = max(1, (int) $this->option('count'));
        $delayMs = max(0, (int) $this->option('delay'));

        $pending = $event->attendees()
            ->where(function ($q) {
                $q->where('is_attended', false)
                    ->orWhereNull('is_attended');
            })
            ->limit($count)
            ->get();

        $missing = $count - $pending->count();

        if ($missing > 0 && $this->option('create')) {
            $created = collect();
            for ($i = 1; $i <= $missing; $i++) {
                $created->push(Attendee::query()->create([
                    'user_id' => null,
                    'event_id' => $event->id,
                    'ticket_code' => TicketService::generateTicketCode(),
                    'ticket_expires_at' => TicketService::defaultExpirationForEvent($event),
                    'first_name' => 'Test',
                    'last_name' => 'Guest '.$i,
                    'contact_number' => '0917'.str_pad((string) random_int(1000000, 9999999), 7, '0', STR_PAD_LEFT),
                    'email' => "sim-guest-{$event->id}-{$i}-".random_int(100, 999).'@example.test',
                    'is_paid' => true,
                    'is_attended' => false,
                    'is_walk_in' => true,
                    'data_privacy_consent' => false,
                ]));
            }
            $pending = $pending->concat($created);
            $this->line("Created {$missing} temporary test ticket(s).");
        }

        if ($pending->isEmpty()) {
            $this->warn("No pending tickets left for \"{$event->name}\". Pass --create to auto-generate test tickets, or --reset to clear check-ins.");

            return self::SUCCESS;
        }

        $this->info("Checking in {$pending->count()} guest(s) for \"{$event->name}\" (delay: {$delayMs}ms)...");

        if ($delayMs === 0) {
            // Instant burst: check all in at once and broadcast a single live update
            $ids = $pending->pluck('id')->all();
            Attendee::query()
                ->whereIn('id', $ids)
                ->update([
                    'is_attended' => true,
                    'attended_time' => now(),
                ]);

            LiveDashboardService::notify('attendance_confirmed', $event->id);
            $this->info("Checked in {$pending->count()} guest(s) simultaneously!");

            return self::SUCCESS;
        }

        foreach ($pending as $index => $attendee) {
            $attendee->update([
                'is_attended' => true,
                'attended_time' => now(),
            ]);

            LiveDashboardService::notify('attendance_confirmed', $event->id);
            $step = $index + 1;
            $this->line("  [{$step}/{$pending->count()}] Checked in {$attendee->guest_full_name} ({$attendee->ticket_code})");

            if ($step < $pending->count()) {
                usleep($delayMs * 1000);
            }
        }

        $this->info('Done!');

        return self::SUCCESS;
    }
}

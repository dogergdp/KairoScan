<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\Event;
use App\Models\QrCode;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ResetDemoData extends Command
{
    protected $signature = 'demo:reset {--force : Force reset even if APP_DEMO_MODE is false}';

    protected $description = 'Reset demo events, passes, QR codes, uploaded banners, and re-seed clean demo data.';

    public function handle(): int
    {
        if (! config('demo.enabled') && ! $this->option('force')) {
            $this->error('Refusing to run demo:reset because APP_DEMO_MODE is not enabled. Pass --force to override.');

            return self::FAILURE;
        }

        // Remove any uploaded banners from demo storage
        $disk = Event::bannerDisk();
        try {
            $files = Storage::disk($disk)->files('events');
            if ($files !== []) {
                Storage::disk($disk)->delete($files);
            }
        } catch (\Throwable) {
            // Ignore missing storage directory
        }

        DB::transaction(function (): void {
            Attendee::query()->delete();
            QrCode::query()->delete();
            Event::query()->delete();
            ActivityLog::query()->delete();
        });

        $this->call('db:seed', [
            '--class' => DatabaseSeeder::class,
            '--force' => true,
        ]);

        $this->info('Demo environment reset and re-seeded cleanly.');

        return self::SUCCESS;
    }
}

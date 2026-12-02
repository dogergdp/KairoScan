<?php

use App\Models\ActivityLog;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('qr:deactivate-expired')->everyMinute();
Schedule::command('model:prune', ['--model' => [ActivityLog::class]])->daily();
Schedule::command('attendees:anonymize-finished')->daily();

if (config('demo.enabled')) {
    Schedule::command('demo:reset')->everyTwoHours();
}

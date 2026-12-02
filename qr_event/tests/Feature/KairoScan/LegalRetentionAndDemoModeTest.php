<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

test('public privacy policy and terms of service pages render successfully', function () {
    $this->get(route('legal.privacy'))->assertOk();
    $this->get(route('legal.terms'))->assertOk();
});

test('attendees:anonymize-finished anonymizes old finished events while preserving aggregate counts and active events', function () {
    $oldFinishedEvent = Event::query()->create([
        'name' => 'Old Finished Event',
        'date' => now()->subDays(45)->toDateString(),
        'location' => 'Old Hall',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => true,
        'is_finished' => true,
    ]);
    DB::table('events')
        ->where('id', $oldFinishedEvent->id)
        ->update(['updated_at' => now()->subDays(40)]);

    $activeEvent = Event::query()->create([
        'name' => 'Active Event',
        'date' => now()->addDay()->toDateString(),
        'location' => 'Active Hall',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => false,
        'is_finished' => false,
    ]);

    $oldGuest = Attendee::query()->create([
        'event_id' => $oldFinishedEvent->id,
        'first_name' => 'Carlos',
        'last_name' => 'Mendoza',
        'contact_number' => '09171112222',
        'email' => 'carlos@example.com',
        'is_paid' => true,
        'amount_paid' => 500,
        'is_attended' => true,
        'attended_time' => now()->subDays(45),
        'payment_remarks' => 'GCash ref 123',
    ]);

    $activeGuest = Attendee::query()->create([
        'event_id' => $activeEvent->id,
        'first_name' => 'Dana',
        'last_name' => 'Lopez',
        'contact_number' => '09173334444',
        'email' => 'dana@example.com',
        'is_paid' => true,
    ]);

    $exitCode = Artisan::call('attendees:anonymize-finished', ['--days' => 30]);
    expect($exitCode)->toBe(0);

    $oldGuest->refresh();
    $activeGuest->refresh();

    // Old finished guest PII is scrubbed, aggregate stats preserved
    expect($oldGuest->first_name)->toBe('Anonymized')
        ->and($oldGuest->last_name)->toBe('Guest')
        ->and($oldGuest->contact_number)->toBeNull()
        ->and($oldGuest->email)->toBeNull()
        ->and($oldGuest->payment_remarks)->toBeNull()
        ->and($oldGuest->is_attended)->toBeTrue()
        ->and($oldGuest->is_paid)->toBeTrue()
        ->and((float) $oldGuest->amount_paid)->toBe(500.0);

    // Active event guest PII remains intact
    expect($activeGuest->first_name)->toBe('Dana')
        ->and($activeGuest->email)->toBe('dana@example.com');
});

test('demo login endpoint is disabled when APP_DEMO_MODE is false', function () {
    config(['demo.enabled' => false]);

    $this->post(route('admin.demo-login'), ['persona' => 'admin'])
        ->assertNotFound();
});

test('demo mode supports 1-click login, protects demo credentials, enforces caps, and resets cleanly', function () {
    config([
        'demo.enabled' => true,
        'demo.max_events' => 2,
        'demo.max_guests_per_event' => 2,
        'demo.allow_banner_uploads' => false,
    ]);

    // Seed clean demo environment via demo:reset
    $resetExit = Artisan::call('demo:reset');
    expect($resetExit)->toBe(0);

    $demoAdmin = User::query()->where('email', 'payment@eventqr.demo')->firstOrFail();
    $demoScanner = User::query()->where('email', 'scanner@eventqr.demo')->firstOrFail();

    // 1-click demo login works for Demo Admin and Demo Scanner
    $this->post(route('admin.demo-login'), ['persona' => 'admin'])
        ->assertRedirect(route('dashboard'));
    $this->assertAuthenticatedAs($demoAdmin);

    // Protected demo account cannot change password or profile
    $this->actingAs($demoAdmin)
        ->put(route('user-password.update'), [
            'current_password' => 'demo1234',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])
        ->assertForbidden();

    // Demo mode enforces max_events cap (seeder already created 2 events)
    $this->actingAs($demoAdmin)
        ->post(route('events.store'), [
            'name' => 'Spam Event 3',
            'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        ])
        ->assertSessionHasErrors('name');

    // Scanner 1-click login redirects strictly to /admin/scanner
    $this->post(route('logout'));
    $this->post(route('admin.demo-login'), ['persona' => 'scanner'])
        ->assertRedirect(route('admin.scanner'));
    $this->assertAuthenticatedAs($demoScanner);
});

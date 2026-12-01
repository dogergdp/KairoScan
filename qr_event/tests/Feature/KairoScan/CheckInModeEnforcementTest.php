<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\QrCode;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Str;

function createAdminWithRole(string $roleName): User
{
    $user = User::factory()->create();
    $role = Role::query()->firstOrCreate(['name' => $roleName]);
    $user->roles()->attach($role->id);

    return $user;
}

test('code_checkin mode allows verified paid guests to self check in and blocks unpaid guests on paid events', function () {
    $event = Event::query()->create([
        'name' => 'Paid Conference',
        'date' => now()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '18:00',
        'location' => 'Auditorium',
        'checkin_mode' => Event::CHECKIN_MODE_CODE_ENTRY,
        'is_paid' => true,
        'is_ongoing' => true,
        'is_finished' => false,
        'allow_self_registration' => true,
    ]);

    $attendanceQr = QrCode::query()->create([
        'event_id' => $event->id,
        'name' => 'Code Check-In',
        'purpose' => 'attendance',
        'token' => Str::random(32),
        'code' => '/qr/test',
        'is_active' => true,
    ]);

    $unpaidGuest = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Unpaid',
        'last_name' => 'Guest',
        'contact_number' => '09171110001',
        'email' => 'unpaid@example.com',
        'is_paid' => false,
    ]);

    $paidGuest = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Paid',
        'last_name' => 'Guest',
        'contact_number' => '09171110002',
        'email' => 'paid@example.com',
        'is_paid' => true,
    ]);

    // Verify venue QR session for unpaid guest -> redirected to opaque /pass/{token}?checkin=1
    $this->post(route('qr.verify-code', ['token' => $attendanceQr->token]), [
        'code' => $unpaidGuest->ticket_code,
    ])->assertRedirect(route('tickets.pass', [
        'token' => $unpaidGuest->pass_token,
        'checkin' => 1,
    ]));

    // Self check-in must be blocked for unpaid guest on paid event
    $this->post(route('tickets.pass.checkin', ['token' => $unpaidGuest->pass_token]), [
        'data_privacy_consent' => true,
    ])->assertSessionHasErrors('checkin');

    expect($unpaidGuest->fresh()->is_attended)->toBeFalse();

    // Paid guest verifies venue QR and confirms attendance -> succeeds
    $this->post(route('qr.verify-code', ['token' => $attendanceQr->token]), [
        'code' => $paidGuest->ticket_code,
    ])->assertRedirect(route('tickets.pass', [
        'token' => $paidGuest->pass_token,
        'checkin' => 1,
    ]));

    $this->post(route('tickets.pass.checkin', ['token' => $paidGuest->pass_token]), [
        'data_privacy_consent' => true,
    ])->assertSessionHasNoErrors();

    expect($paidGuest->fresh()->is_attended)->toBeTrue();
});

test('walk-in registration from code_checkin venue qr redirects back with issued passcode', function () {
    $event = Event::query()->create([
        'name' => 'Community Night',
        'date' => now()->toDateString(),
        'location' => 'Hall B',
        'checkin_mode' => Event::CHECKIN_MODE_CODE_ENTRY,
        'is_paid' => false,
        'is_ongoing' => true,
        'is_finished' => false,
        'allow_self_registration' => true,
    ]);

    $token = Str::random(32);
    QrCode::query()->create([
        'event_id' => $event->id,
        'name' => 'Code Check-In',
        'purpose' => 'attendance',
        'token' => $token,
        'code' => '/qr/'.$token,
        'is_active' => true,
    ]);

    $response = $this->post(route('events.register.store', ['event' => $event->id]), [
        'first_name' => 'Walk',
        'last_name' => 'In',
        'contact_number' => '09179998888',
        'email' => 'walkin@example.com',
        'is_walk_in' => true,
        'qr_token' => $token,
        'data_privacy_consent' => true,
    ]);

    $attendee = Attendee::query()->where('event_id', $event->id)->firstOrFail();

    $response->assertRedirect(route('qr.view', ['token' => $token]))
        ->assertSessionHas('issued_passcode', $attendee->ticket_code);

    expect($attendee->is_walk_in)->toBeTrue();
});

test('manual_only mode rejects both guest self check-in and admin qr scanner', function () {
    $event = Event::query()->create([
        'name' => 'VIP Dinner',
        'date' => now()->toDateString(),
        'location' => 'Ballroom',
        'checkin_mode' => Event::CHECKIN_MODE_MANUAL_ONLY,
        'is_paid' => false,
        'is_ongoing' => true,
        'is_finished' => false,
    ]);

    $attendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'VIP',
        'last_name' => 'Guest',
        'contact_number' => '09175554444',
        'email' => 'vip@example.com',
        'is_paid' => true,
    ]);

    // Self check-in rejected
    $this->post(route('tickets.pass.checkin', ['token' => $attendee->pass_token]), [
        'data_privacy_consent' => true,
    ])->assertSessionHasErrors('checkin');

    // Admin scanner JSON decipher & check-in rejected with 422
    $admin = createAdminWithRole('super-admin');

    $this->actingAs($admin)
        ->postJson(route('admin.tickets.decipher'), [
            'payload' => $attendee->ticket_code,
        ])
        ->assertStatus(422)
        ->assertJsonPath('found', false);

    $this->actingAs($admin)
        ->postJson(route('admin.tickets.checkin', ['attendee' => $attendee->id]), [
            'is_attended' => true,
        ])
        ->assertStatus(422);
});

test('event check-in mode cannot be changed after event creation', function () {
    $admin = createAdminWithRole('super-admin');

    $event = Event::query()->create([
        'name' => 'Locked Mode Event',
        'date' => now()->addDays(2)->toDateString(),
        'location' => 'Room 101',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => false,
    ]);

    $this->actingAs($admin)
        ->put(route('events.update', ['event' => $event->id]), [
            'name' => 'Locked Mode Event',
            'checkin_mode' => Event::CHECKIN_MODE_CODE_ENTRY,
        ])
        ->assertSessionHasErrors('checkin_mode');

    expect($event->fresh()->checkin_mode)->toBe(Event::CHECKIN_MODE_QR_TICKET);
});

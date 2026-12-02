<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use App\Services\GuestImportService;
use App\Services\TicketService;
use Illuminate\Http\UploadedFile;

function makeComplianceAdmin(string $roleName = 'admin-payment'): User
{
    $user = User::factory()->create();
    $role = Role::query()->firstOrCreate(['name' => $roleName]);
    $user->roles()->attach($role->id);

    return $user;
}

test('public registration does not leak existing guest pass or passcode when details match', function () {
    $event = Event::query()->create([
        'name' => 'Privacy Summit',
        'date' => now()->addDay()->toDateString(),
        'location' => 'Main Hall',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => true,
        'allow_self_registration' => true,
    ]);

    $existing = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Maria',
        'last_name' => 'Santos',
        'contact_number' => '09171234567',
        'email' => 'maria.private@example.com',
        'is_paid' => true,
        'amount_paid' => 1500,
    ]);

    // An attacker submitting Maria's name + phone must NOT be redirected to her pass or receive her passcode
    $response = $this->post(route('events.register.store', ['event' => $event->id]), [
        'first_name' => 'Maria',
        'last_name' => 'Santos',
        'contact_number' => '09171234567',
        'email' => 'attacker@example.com',
        'data_privacy_consent' => true,
    ]);

    $response->assertSessionHasErrors('event')
        ->assertSessionMissing('issued_passcode');

    expect($response->headers->get('Location') ?? '')->not->toContain($existing->pass_token)
        ->and($response->headers->get('Location') ?? '')->not->toContain($existing->ticket_code);
});

test('csv imports require organizer consent attestation and do not fabricate guest consent', function () {
    $admin = makeComplianceAdmin('admin-payment');
    $event = Event::query()->create([
        'name' => 'Import Test Event',
        'date' => now()->addDay()->toDateString(),
        'location' => 'Hall 1',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'created_by' => $admin->id,
    ]);

    $csv = "first_name,last_name,contact_number,email\nJuan,Dela Cruz,09170001234,juan@example.com\n";
    $file = UploadedFile::fake()->createWithContent('guests.csv', $csv);

    // Without organizer consent confirmation -> rejected
    $this->actingAs($admin)
        ->post(route('events.attendees.import-guests', $event), [
            'file' => $file,
        ])
        ->assertSessionHasErrors('organizer_consent_confirmed');

    // Direct service import does not fabricate guest data_privacy_consent = true
    $service = new GuestImportService;
    $service->importFromArray([[
        'first_name' => 'Juan',
        'last_name' => 'Dela Cruz',
        'contact_number' => '09170001234',
        'email' => 'juan@example.com',
    ]], $event);

    $imported = Attendee::query()->where('event_id', $event->id)->firstOrFail();
    expect($imported->data_privacy_consent)->toBeFalse();
});

test('admin and staff account creation rejects missing or short passwords', function () {
    $superAdmin = makeComplianceAdmin('super-admin');

    // Blank password must NOT default to phone number
    $this->actingAs($superAdmin)
        ->post(route('admin.admin-accounts.store'), [
            'first_name' => 'Weak',
            'last_name' => 'User',
            'contact_number' => '09175556666',
            'email' => 'weak@example.com',
            'role' => 'scanner',
        ])
        ->assertSessionHasErrors('password');

    // Short 4-char password must be rejected
    $this->actingAs($superAdmin)
        ->post(route('admin.admin-accounts.store'), [
            'first_name' => 'Short',
            'last_name' => 'Pass',
            'contact_number' => '09175556667',
            'email' => 'short@example.com',
            'role' => 'scanner',
            'password' => '1234',
            'password_confirmation' => '1234',
        ])
        ->assertSessionHasErrors('password');
});

test('public ticket serialization masks guest contact number and email while admin view keeps full details', function () {
    $event = Event::query()->create([
        'name' => 'Masked Pass Event',
        'date' => now()->addDay()->toDateString(),
        'location' => 'Main Room',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
    ]);

    $attendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Elena',
        'last_name' => 'Reyes',
        'contact_number' => '09171234567',
        'email' => 'elena.reyes@example.com',
        'is_paid' => true,
    ]);

    $publicPayload = TicketService::serializeTicket($attendee, true, true);
    $adminPayload = TicketService::serializeTicket($attendee, true, false);

    expect($publicPayload['contact_number'])->toBe('0917 ••• 4567')
        ->and($publicPayload['email'])->toBe('el***@example.com')
        ->and($adminPayload['contact_number'])->toBe('09171234567')
        ->and($adminPayload['email'])->toBe('elena.reyes@example.com');
});

<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use App\Services\TicketService;

function makeStaffUser(string $roleName): User
{
    $user = User::factory()->create();
    $role = Role::query()->firstOrCreate(['name' => $roleName]);
    $user->roles()->attach($role->id);

    return $user;
}

function makeEvent(array $overrides = []): Event
{
    return Event::query()->create(array_merge([
        'name' => 'KairoScan Summit',
        'date' => now()->addDay()->toDateString(),
        'start_time' => '09:00',
        'end_time' => '17:00',
        'description' => 'Annual gathering',
        'location' => 'Main Hall',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => false,
        'is_ongoing' => true,
        'is_finished' => false,
        'allow_self_registration' => true,
    ], $overrides));
}

test('encrypted digital pass qr is opaque, contains no passcode, and is rejected on public lookup', function () {
    $event = makeEvent(['checkin_mode' => Event::CHECKIN_MODE_QR_TICKET]);
    $attendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Jane',
        'last_name' => 'Doe',
        'contact_number' => '09171234567',
        'email' => 'jane@example.com',
        'is_paid' => true,
    ]);

    $qrPayload = TicketService::encryptQrPayload($attendee);

    expect($qrPayload)->not->toContain($attendee->ticket_code)
        ->and($qrPayload)->not->toStartWith(TicketService::QR_PREFIX)
        ->and($qrPayload)->not->toContain('http')
        ->and(TicketService::looksLikeEncryptedQr($qrPayload))->toBeTrue();

    // Public /ticket/lookup must reject encrypted digital pass QRs
    $publicResponse = $this->post(route('tickets.lookup'), [
        'code' => $qrPayload,
    ]);
    $publicResponse->assertSessionHasErrors('code');

    // Authorized staff universal scanner can decipher it
    $scanner = makeStaffUser('scanner');
    $staffResponse = $this->actingAs($scanner)
        ->postJson(route('admin.tickets.decipher'), [
            'payload' => $qrPayload,
            'event_id' => $event->id,
        ]);

    $staffResponse->assertOk()
        ->assertJsonPath('found', true)
        ->assertJsonPath('source', 'encrypted_qr')
        ->assertJsonPath('ticket.id', $attendee->id);
});

test('passcode lookup and legacy ticket url redirect to opaque /pass/{token} url', function () {
    $event = makeEvent(['checkin_mode' => Event::CHECKIN_MODE_QR_TICKET]);
    $attendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Alex',
        'last_name' => 'Rivera',
        'contact_number' => '09170001111',
        'email' => 'alex@example.com',
        'is_paid' => true,
    ]);

    expect($attendee->pass_token)->not->toBeEmpty()
        ->and($attendee->pass_token)->not->toBe($attendee->ticket_code);

    $this->post(route('tickets.lookup'), ['code' => $attendee->ticket_code])
        ->assertRedirect(route('tickets.pass', ['token' => $attendee->pass_token]));

    $this->get(route('tickets.show', ['code' => $attendee->ticket_code]))
        ->assertRedirect(route('tickets.pass', ['token' => $attendee->pass_token]));

    $this->get(route('tickets.pass', ['token' => $attendee->pass_token]))
        ->assertOk();
});

test('digital ticket remains active until the event is marked finished', function () {
    $event = makeEvent([
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_finished' => false,
    ]);

    $attendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Sam',
        'last_name' => 'Cruz',
        'contact_number' => '09172223333',
        'email' => 'sam@example.com',
        'ticket_expires_at' => now()->subDays(2), // even past timestamp, event is not finished
        'is_paid' => true,
    ]);

    $activeSerialized = TicketService::serializeTicket($attendee, true);
    expect($attendee->isTicketExpired())->toBeFalse()
        ->and($activeSerialized['is_expired'])->toBeFalse()
        ->and($activeSerialized['qr_payload'])->not->toBeNull();

    // Once the event is finished, pass expires and QR payload is withheld
    $event->update(['is_finished' => true, 'is_ongoing' => false]);
    $attendee->refresh();

    $finishedSerialized = TicketService::serializeTicket($attendee, true);
    expect($attendee->isTicketExpired())->toBeTrue()
        ->and($finishedSerialized['is_expired'])->toBeTrue()
        ->and($finishedSerialized['qr_payload'])->toBeNull();
});

<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use App\Services\TicketService;

function makeUserWithRole(string $roleName): User
{
    $user = User::factory()->create();
    $role = Role::query()->firstOrCreate(['name' => $roleName]);
    $user->roles()->attach($role->id);

    return $user;
}

test('scanner-only accounts are restricted to the scanner page and cannot check in unpaid guests', function () {
    $scanner = makeUserWithRole('scanner');

    $event = Event::query()->create([
        'name' => 'Paid Gala',
        'date' => now()->toDateString(),
        'location' => 'Grand Hall',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => true,
        'is_ongoing' => true,
        'is_finished' => false,
    ]);

    $unpaidAttendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'No',
        'last_name' => 'Pay',
        'contact_number' => '09173332221',
        'email' => 'nopay@example.com',
        'is_paid' => false,
    ]);

    $paidAttendee = Attendee::query()->create([
        'event_id' => $event->id,
        'first_name' => 'Yes',
        'last_name' => 'Pay',
        'contact_number' => '09173332222',
        'email' => 'yespay@example.com',
        'is_paid' => true,
    ]);

    // Scanner is redirected away from dashboard/reports/events to /admin/scanner
    $this->actingAs($scanner)
        ->get(route('dashboard'))
        ->assertRedirect(route('admin.scanner'));

    $this->actingAs($scanner)
        ->get(route('admin.reports'))
        ->assertRedirect(route('admin.scanner'));

    $this->actingAs($scanner)
        ->get(route('admin.scanner'))
        ->assertOk();

    // Scanner cannot check in an unpaid guest on a paid event
    $this->actingAs($scanner)
        ->postJson(route('admin.tickets.checkin', ['attendee' => $unpaidAttendee->id]), [
            'is_attended' => true,
        ])
        ->assertForbidden();

    expect($unpaidAttendee->fresh()->is_attended)->toBeFalse();

    // Scanner CAN decipher & check in a paid guest via opaque encrypted QR
    $qrPayload = TicketService::encryptQrPayload($paidAttendee);

    $this->actingAs($scanner)
        ->postJson(route('admin.tickets.decipher'), [
            'payload' => $qrPayload,
            'event_id' => $event->id,
        ])
        ->assertOk()
        ->assertJsonPath('found', true);

    $this->actingAs($scanner)
        ->postJson(route('admin.tickets.checkin', ['attendee' => $paidAttendee->id]), [
            'is_attended' => true,
        ])
        ->assertOk();

    expect($paidAttendee->fresh()->is_attended)->toBeTrue();
});

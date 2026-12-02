<?php

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Role;
use App\Models\User;
use App\Services\TicketService;

function createAccountWithRole(string $roleName, ?int $ownerAdminId = null): User
{
    $user = User::factory()->create([
        'owner_admin_id' => $ownerAdminId,
    ]);
    $role = Role::query()->firstOrCreate(['name' => $roleName]);
    $user->roles()->attach($role->id);

    return $user;
}

test('admins only see and manage their own events while super admin oversees all events', function () {
    $superAdmin = createAccountWithRole('super-admin');
    $adminA = createAccountWithRole('admin-payment');
    $adminB = createAccountWithRole('admin-payment');

    // Admin A creates an event -> automatically owned by Admin A
    $this->actingAs($adminA)
        ->post(route('events.store'), [
            'name' => 'Admin A Summit',
            'date' => now()->addDays(2)->toDateString(),
            'location' => 'Hall A',
            'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        ])
        ->assertRedirect();

    $eventA = Event::query()->where('name', 'Admin A Summit')->firstOrFail();
    expect($eventA->created_by)->toBe($adminA->id);

    $eventB = Event::query()->create([
        'name' => 'Admin B Expo',
        'date' => now()->addDays(3)->toDateString(),
        'location' => 'Hall B',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'created_by' => $adminB->id,
    ]);

    $attendeeB = Attendee::query()->create([
        'event_id' => $eventB->id,
        'first_name' => 'Guest',
        'last_name' => 'Bravo',
        'contact_number' => '09178880001',
        'email' => 'bravo@example.com',
        'is_paid' => true,
    ]);

    // Admin A can access Event A
    $this->actingAs($adminA)->get(route('events.show', $eventA))->assertOk();
    $this->actingAs($adminA)->get(route('events.edit', $eventA))->assertOk();

    // Admin A CANNOT view, edit, delete, export, or scan Event B
    $this->actingAs($adminA)->get(route('events.show', $eventB))->assertForbidden();
    $this->actingAs($adminA)->get(route('events.attendees', $eventB))->assertForbidden();
    $this->actingAs($adminA)->get(route('events.edit', $eventB))->assertForbidden();
    $this->actingAs($adminA)->delete(route('events.destroy', $eventB))->assertForbidden();
    $this->actingAs($adminA)->get(route('events.attendees.export-importable', $eventB))->assertForbidden();
    $this->actingAs($adminA)->get(route('admin.reports.export.event.attendees', $eventB))->assertForbidden();

    $qrB = TicketService::encryptQrPayload($attendeeB);
    $this->actingAs($adminA)
        ->postJson(route('admin.tickets.decipher'), ['payload' => $qrB])
        ->assertForbidden();

    // Super Admin can oversee BOTH Event A and Event B
    $this->actingAs($superAdmin)->get(route('events.show', $eventA))->assertOk();
    $this->actingAs($superAdmin)->get(route('events.show', $eventB))->assertOk();
    $this->actingAs($superAdmin)
        ->postJson(route('admin.tickets.decipher'), ['payload' => $qrB])
        ->assertOk()
        ->assertJsonPath('found', true);
});

test('non-admin roles (user-admin and scanner) cannot create events', function () {
    $adminA = createAccountWithRole('admin-payment');
    $staff = createAccountWithRole('user-admin', $adminA->id);
    $scanner = createAccountWithRole('scanner', $adminA->id);

    $this->actingAs($staff)->get(route('events.create'))->assertForbidden();
    $this->actingAs($staff)
        ->post(route('events.store'), [
            'name' => 'Unauthorized Staff Event',
            'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        ])
        ->assertForbidden();

    // Scanner is redirected away from non-scanner routes by AdminOnly middleware
    $this->actingAs($scanner)->get(route('events.create'))->assertRedirect(route('admin.scanner'));
});

test('staff and scanners assigned to an admin only access that admin events', function () {
    $adminA = createAccountWithRole('admin-payment');
    $adminB = createAccountWithRole('admin-payment');
    $scannerA = createAccountWithRole('scanner', $adminA->id);
    $staffA = createAccountWithRole('user-admin', $adminA->id);

    $eventA = Event::query()->create([
        'name' => 'Team A Event',
        'date' => now()->toDateString(),
        'location' => 'Room A',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => false,
        'created_by' => $adminA->id,
    ]);

    $eventB = Event::query()->create([
        'name' => 'Team B Event',
        'date' => now()->toDateString(),
        'location' => 'Room B',
        'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
        'is_paid' => false,
        'created_by' => $adminB->id,
    ]);

    $guestA = Attendee::query()->create([
        'event_id' => $eventA->id,
        'first_name' => 'Alice',
        'last_name' => 'A',
        'contact_number' => '09171000001',
        'email' => 'alice@example.com',
        'is_paid' => true,
    ]);

    $guestB = Attendee::query()->create([
        'event_id' => $eventB->id,
        'first_name' => 'Bob',
        'last_name' => 'B',
        'contact_number' => '09171000002',
        'email' => 'bob@example.com',
        'is_paid' => true,
    ]);

    // Scanner A can decipher & check in Guest A, but gets 403 on Guest B
    $this->actingAs($scannerA)
        ->postJson(route('admin.tickets.decipher'), ['payload' => TicketService::encryptQrPayload($guestA)])
        ->assertOk()
        ->assertJsonPath('found', true);

    $this->actingAs($scannerA)
        ->postJson(route('admin.tickets.decipher'), ['payload' => TicketService::encryptQrPayload($guestB)])
        ->assertForbidden();

    $this->actingAs($scannerA)
        ->postJson(route('admin.tickets.checkin', $guestB), ['is_attended' => true])
        ->assertForbidden();

    // Staff A can view Event A attendees, but gets 403 on Event B
    $this->actingAs($staffA)->get(route('events.attendees', $eventA))->assertOk();
    $this->actingAs($staffA)->get(route('events.attendees', $eventB))->assertForbidden();
});

test('regular admins can create their own staff and scanners but cannot create admins or edit other teams staff', function () {
    $adminA = createAccountWithRole('admin-payment');
    $adminB = createAccountWithRole('admin-payment');
    $staffB = createAccountWithRole('user-admin', $adminB->id);

    // Admin A can create a scanner under their own account
    $this->actingAs($adminA)
        ->post(route('admin.admin-accounts.store'), [
            'first_name' => 'Gate',
            'last_name' => 'Scanner',
            'contact_number' => '09176665555',
            'email' => 'gate.scanner@example.com',
            'role' => 'scanner',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])
        ->assertRedirect(route('admin.admin-accounts.index'));

    $createdScanner = User::query()->where('email', 'gate.scanner@example.com')->firstOrFail();
    expect($createdScanner->owner_admin_id)->toBe($adminA->id)
        ->and($createdScanner->isScannerOnly())->toBeTrue();

    // Admin A cannot create another admin-payment account
    $this->actingAs($adminA)
        ->post(route('admin.admin-accounts.store'), [
            'first_name' => 'Rogue',
            'last_name' => 'Admin',
            'contact_number' => '09176665556',
            'email' => 'rogue.admin@example.com',
            'role' => 'admin-payment',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])
        ->assertSessionHasErrors('role');

    // Admin A cannot edit Admin B's staff
    $this->actingAs($adminA)
        ->get(route('admin.admin-accounts.edit', $staffB))
        ->assertForbidden();
});

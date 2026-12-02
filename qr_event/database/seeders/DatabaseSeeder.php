<?php

namespace Database\Seeders;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\QrCode;
use App\Models\Role;
use App\Models\User;
use App\Services\TicketService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed admin roles/accounts, sample events (in both check-in modes), and temporary guest tickets.
     * Regular attendees do NOT have User accounts.
     */
    public function run(): void
    {
        $superAdminRole = Role::firstOrCreate(['name' => 'super-admin']);
        $adminPaymentRole = Role::firstOrCreate(['name' => 'admin-payment']);
        $userAdminRole = Role::firstOrCreate(['name' => 'user-admin']);
        $scannerRole = Role::firstOrCreate(['name' => 'scanner']);
        $adminRole = Role::firstOrCreate(['name' => 'admin']);

        $adminPassword = (string) env('DEMO_ADMIN_PASSWORD', 'demo1234');

        // Super Admin - Full system control
        $superAdmin = User::updateOrCreate(
            ['contact_number' => '09000000001'],
            [
                'first_name' => 'Super',
                'last_name' => 'Admin',
                'email' => 'admin@eventqr.demo',
                'password' => Hash::make($adminPassword),
            ]
        );
        $superAdmin->roles()->sync([$superAdminRole->id, $adminRole->id]);

        // Payment Admin - Manages payments, events, and guest imports
        $paymentAdmin = User::updateOrCreate(
            ['contact_number' => '09000000002'],
            [
                'first_name' => 'Payment',
                'last_name' => 'Manager',
                'email' => 'payment@eventqr.demo',
                'password' => Hash::make($adminPassword),
            ]
        );
        $paymentAdmin->roles()->sync([$adminPaymentRole->id]);

        // Check-In Staff - Scans QR tickets and marks attendance
        $staffAccounts = [
            ['first' => 'CheckIn', 'last' => 'Staff One', 'contact' => '09000000003', 'email' => 'staff1@eventqr.demo'],
            ['first' => 'CheckIn', 'last' => 'Staff Two', 'contact' => '09000000004', 'email' => 'staff2@eventqr.demo'],
        ];

        foreach ($staffAccounts as $staff) {
            $userAdmin = User::updateOrCreate(
                ['contact_number' => $staff['contact']],
                [
                    'owner_admin_id' => $paymentAdmin->id,
                    'first_name' => $staff['first'],
                    'last_name' => $staff['last'],
                    'email' => $staff['email'],
                    'password' => Hash::make($adminPassword),
                ]
            );
            $userAdmin->roles()->sync([$userAdminRole->id]);
        }

        // Dedicated QR Scanner Account - Check-in scanner only, assigned to Demo Admin
        $scannerAccount = User::updateOrCreate(
            ['contact_number' => '09000000005'],
            [
                'owner_admin_id' => $paymentAdmin->id,
                'first_name' => 'Gate',
                'last_name' => 'Scanner',
                'email' => 'scanner@eventqr.demo',
                'password' => Hash::make($adminPassword),
            ]
        );
        $scannerAccount->roles()->sync([$scannerRole->id]);

        // Sample Event 1: Encrypted QR Ticket Image mode (Default)
        $qrTicketEvent = Event::firstOrCreate(
            ['name' => 'Community Tech Summit 2026'],
            [
                'created_by' => $paymentAdmin->id,
                'date' => now()->toDateString(),
                'start_time' => '09:00',
                'end_time' => '17:00',
                'location' => 'Main Convention Hall',
                'description' => 'Uses encrypted QR ticket images decipherable only by the website Admin Scanner.',
                'is_ongoing' => true,
                'is_finished' => false,
                'is_paid' => true,
                'checkin_mode' => Event::CHECKIN_MODE_QR_TICKET,
            ]
        );

        // Sample Event 2: Event QR + Special Ticket Code mode
        $codeCheckinEvent = Event::firstOrCreate(
            ['name' => 'Annual Workshop Series 2026'],
            [
                'created_by' => $paymentAdmin->id,
                'date' => now()->addDays(7)->toDateString(),
                'start_time' => '13:00',
                'end_time' => '18:00',
                'location' => 'Auditorium B',
                'description' => 'Guests scan the Event Check-In QR and type their special temporary ticket code.',
                'is_ongoing' => true,
                'is_finished' => false,
                'is_paid' => false,
                'checkin_mode' => Event::CHECKIN_MODE_CODE_ENTRY,
            ]
        );

        foreach ([$qrTicketEvent, $codeCheckinEvent] as $event) {
            QrCode::firstOrCreate(
                ['event_id' => $event->id, 'purpose' => 'pre-registration'],
                [
                    'name' => 'Guest Registration',
                    'token' => $preToken = Str::random(32),
                    'code' => '/qr/'.$preToken,
                    'is_active' => true,
                    'expires_at' => now()->addDays(30),
                ]
            );

            QrCode::firstOrCreate(
                ['event_id' => $event->id, 'purpose' => 'attendance'],
                [
                    'name' => 'Code Check-In',
                    'token' => $attToken = Str::random(32),
                    'code' => '/qr/'.$attToken,
                    'is_active' => true,
                    'expires_at' => now()->addDays(30),
                ]
            );
        }

        // Sample Temporary Guest Tickets (Name, Contact Number, Email + Payment/Check-In)
        Attendee::updateOrCreate(
            ['ticket_code' => 'DEMO-1001'],
            [
                'user_id' => null,
                'event_id' => $qrTicketEvent->id,
                'ticket_expires_at' => TicketService::defaultExpirationForEvent($qrTicketEvent),
                'first_name' => 'Alex',
                'last_name' => 'Rivera',
                'contact_number' => '09171000001',
                'email' => 'alex.rivera@example.com',
                'is_attended' => true,
                'attended_time' => now(),
                'is_walk_in' => false,
                'is_paid' => true,
                'amount_paid' => 200,
                'payment_type' => 'cash',
                'data_privacy_consent' => true,
            ]
        );

        Attendee::updateOrCreate(
            ['ticket_code' => 'DEMO-1002'],
            [
                'user_id' => null,
                'event_id' => $qrTicketEvent->id,
                'ticket_expires_at' => TicketService::defaultExpirationForEvent($qrTicketEvent),
                'first_name' => 'Jamie',
                'last_name' => 'Santos',
                'contact_number' => '09171000002',
                'email' => 'jamie.santos@example.com',
                'is_attended' => false,
                'is_walk_in' => false,
                'is_paid' => false,
                'amount_paid' => null,
                'data_privacy_consent' => true,
            ]
        );

        Attendee::updateOrCreate(
            ['ticket_code' => 'DEMO-2001'],
            [
                'user_id' => null,
                'event_id' => $codeCheckinEvent->id,
                'ticket_expires_at' => TicketService::defaultExpirationForEvent($codeCheckinEvent),
                'first_name' => 'Morgan',
                'last_name' => 'Cruz',
                'contact_number' => '09171000003',
                'email' => 'morgan.cruz@example.com',
                'is_attended' => false,
                'is_walk_in' => false,
                'is_paid' => true,
                'amount_paid' => 200,
                'payment_type' => 'gcash',
                'data_privacy_consent' => true,
            ]
        );
    }
}

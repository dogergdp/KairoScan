<?php

use App\Http\Controllers\Admin\AdminAccountController;
use App\Http\Controllers\Admin\AttendeeController as AdminAttendeeController;
use App\Http\Controllers\Admin\EventPerformanceController;
use App\Http\Controllers\Admin\ImportController as AdminImportController;
use App\Http\Controllers\Admin\LogController as AdminLogController;
use App\Http\Controllers\Auth\DemoAuthController;
use App\Http\Controllers\Auth\PasskeyAuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\QrCodeController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TicketController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Public Welcome Screen & QR Scanner (no user accounts required)
Route::get('/', fn () => Inertia::render('welcome'))->name('home');
Route::get('scan', fn () => Inertia::render('scan'))->name('scan');
Route::get('privacy', fn () => Inertia::render('legal/privacy', [
    'appName' => config('app.name', 'KairoScan'),
    'privacyEmail' => config('app.privacy_contact_email', 'privacy@kairoscan.app'),
    'retentionDays' => (int) config('app.attendee_pii_retention_days', 30),
]))->name('legal.privacy');
Route::get('terms', fn () => Inertia::render('legal/terms', [
    'appName' => config('app.name', 'KairoScan'),
    'privacyEmail' => config('app.privacy_contact_email', 'privacy@kairoscan.app'),
]))->name('legal.terms');

Route::get('ticket', fn () => redirect()->route('scan'))->name('tickets.index');
Route::post('ticket/lookup', [TicketController::class, 'lookup'])
    ->middleware('throttle:ticket-lookup')
    ->name('tickets.lookup');
Route::get('pass/{token}', [TicketController::class, 'showByToken'])
    ->middleware('throttle:ticket-lookup')
    ->name('tickets.pass');
Route::post('pass/{token}/checkin', [TicketController::class, 'selfCheckInByToken'])
    ->middleware('throttle:ticket-checkin')
    ->name('tickets.pass.checkin');
Route::get('ticket/{code}', [TicketController::class, 'show'])
    ->middleware('throttle:ticket-lookup')
    ->name('tickets.show');
Route::post('ticket/{code}/checkin', [TicketController::class, 'selfCheckIn'])
    ->middleware('throttle:ticket-checkin')
    ->name('tickets.checkin');

// Public event registration -> issues temporary ticket immediately
Route::get('events/{event}/register', [TicketController::class, 'showRegister'])
    ->middleware('throttle:qr-public')
    ->name('events.register.show');
Route::post('events/{event}/register', [TicketController::class, 'register'])
    ->middleware('throttle:ticket-register')
    ->name('events.register.store');

// Public Event QR routes (pre-registration form OR special code check-in entry)
Route::get('qr/{token}', [QrCodeController::class, 'view'])
    ->middleware('throttle:qr-public')
    ->name('qr.view');
Route::post('qr/{token}/verify-code', [QrCodeController::class, 'verifyCode'])
    ->middleware('throttle:ticket-lookup')
    ->name('qr.verify-code');

// Admin entry point -> redirect to scanner/dashboard if signed in as admin, otherwise admin login
Route::get('admin', function (\Illuminate\Http\Request $request) {
    if ($request->user()?->isScannerOnly()) {
        return redirect()->route('admin.scanner');
    }

    if ($request->user()?->isAdmin()) {
        return redirect()->route('dashboard');
    }

    return redirect()->route('admin.login');
})->name('admin.index');

// One-click Demo Login (strictly returns 404 unless APP_DEMO_MODE=true)
Route::post('admin/demo-login', [DemoAuthController::class, 'login'])
    ->middleware('throttle:passkey-auth')
    ->name('admin.demo-login');

// Admin-only authentication
Route::middleware('guest')->group(function () {
    Route::get('admin/login', fn () => Inertia::render('auth/admin-login'))->name('admin.login');
    Route::post('passkeys/authentication-options', [PasskeyAuthController::class, 'authenticationOptions'])
        ->middleware('throttle:passkey-auth')
        ->name('passkeys.authentication_options');
    Route::post('passkeys/authenticate', [PasskeyAuthController::class, 'authenticate'])
        ->middleware('throttle:passkey-auth')
        ->name('passkeys.authenticate');
});

// Admin Dashboard
Route::get('dashboard', [DashboardController::class, 'index'])
    ->middleware(['auth', 'admin'])
    ->name('dashboard');

Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    // Built-in Admin Website QR Ticket Scanner
    Route::get('scanner', [TicketController::class, 'scanner'])->name('scanner');
    Route::post('tickets/decipher', [TicketController::class, 'decipher'])
        ->middleware('throttle:admin-scanner')
        ->name('tickets.decipher');
    Route::post('tickets/{attendee}/checkin', [TicketController::class, 'adminCheckIn'])
        ->middleware('throttle:admin-scanner')
        ->name('tickets.checkin');
    Route::post('tickets/{attendee}/payment', [TicketController::class, 'adminMarkPaid'])
        ->middleware('throttle:admin-writes')
        ->name('tickets.payment');
    Route::patch('tickets/{attendee}', [TicketController::class, 'adminUpdateDetails'])
        ->middleware('throttle:admin-writes')
        ->name('tickets.update');

    // Admin Accounts (super-admin only)
    Route::get('admin-accounts', [AdminAccountController::class, 'index'])->name('admin-accounts.index');
    Route::get('admin-accounts/create', [AdminAccountController::class, 'create'])->name('admin-accounts.create');
    Route::post('admin-accounts', [AdminAccountController::class, 'store'])
        ->middleware('throttle:admin-writes')
        ->name('admin-accounts.store');
    Route::get('admin-accounts/{admin}/edit', [AdminAccountController::class, 'edit'])->name('admin-accounts.edit');
    Route::put('admin-accounts/{admin}', [AdminAccountController::class, 'update'])
        ->middleware('throttle:admin-writes')
        ->name('admin-accounts.update');

    // Event Tickets / Attendees (scoped per event, no user accounts or cross-event tracking)
    Route::get('attendees', [AdminAttendeeController::class, 'index'])->name('attendees');
    Route::post('attendees', [AdminAttendeeController::class, 'store'])
        ->middleware('throttle:admin-writes')
        ->name('attendees.store');
    Route::delete('attendees/{attendee}', [AdminAttendeeController::class, 'destroy'])
        ->middleware('throttle:admin-writes')
        ->name('attendees.destroy');
    Route::patch('attendees/{attendee}/payment', [AdminAttendeeController::class, 'updatePaymentStatus'])
        ->middleware('throttle:admin-writes')
        ->name('attendees.payment');
    Route::patch('attendees/{attendee}/assigned-values', [AdminAttendeeController::class, 'updateAssignedValues'])
        ->middleware('throttle:admin-writes')
        ->name('attendees.assigned-values');

    Route::get('qr-codes', [QrCodeController::class, 'listAll'])->name('qr-codes');
    Route::get('qr/{qrCode}/view', [QrCodeController::class, 'adminView'])->name('qr.view');

    Route::get('reports', [ReportController::class, 'index'])->name('reports');
    Route::get('event-performance', [EventPerformanceController::class, 'index'])->name('event-performance');
    Route::get('logs', [AdminLogController::class, 'index'])->name('logs');

    Route::middleware('throttle:admin-exports')->group(function () {
        Route::get('reports/export/events', [ReportController::class, 'exportEvents'])->name('reports.export.events');
        Route::get('reports/export/attendance-details', [ReportController::class, 'exportAttendanceDetails'])->name('reports.export.attendance-details');
        Route::get('reports/export/logs', [ReportController::class, 'exportLogs'])->name('reports.export.logs');
        Route::get('reports/export/event/{event}/attendees', [ReportController::class, 'exportEventAttendees'])->name('reports.export.event.attendees');
    });
});

Route::middleware(['auth', 'admin'])->prefix('events')->name('events.')->group(function () {
    Route::get('/', [EventController::class, 'index'])->name('index');
    Route::get('create', [EventController::class, 'create'])->name('create');
    Route::post('/', [EventController::class, 'store'])
        ->middleware('throttle:admin-writes')
        ->name('store');
    Route::get('{event}/attendees/export', [EventController::class, 'exportAttendees'])
        ->middleware('throttle:admin-exports')
        ->name('attendees.export');
    Route::get('{event}/attendees/export-importable', [AdminImportController::class, 'exportImportableGuests'])
        ->middleware('throttle:admin-exports')
        ->name('attendees.export-importable');
    Route::get('{event}/attendees', [EventController::class, 'showAttendees'])->name('attendees');
    Route::patch('{event}/attendees/{attendee}/attendance', [EventController::class, 'updateAttendance'])
        ->middleware('throttle:admin-scanner')
        ->name('attendees.attendance');
    Route::post('{event}/attendees/import-guests', [AdminImportController::class, 'importGuests'])
        ->middleware('throttle:admin-exports')
        ->name('attendees.import-guests');
    Route::get('{event}/edit', [EventController::class, 'edit'])->name('edit');
    Route::get('{event}/qr-display', [EventController::class, 'qrDisplay'])->name('qr-display');
    Route::get('{event}/live-counter', [EventController::class, 'liveCounter'])->name('live-counter');
    Route::put('{event}', [EventController::class, 'update'])
        ->middleware('throttle:admin-writes')
        ->name('update');
    Route::patch('{event}/checkin-mode', [EventController::class, 'updateCheckinMode'])
        ->middleware('throttle:admin-writes')
        ->name('checkin-mode');
    Route::delete('{event}', [EventController::class, 'destroy'])
        ->middleware('throttle:admin-writes')
        ->name('destroy');
    Route::get('{event}/qr', [QrCodeController::class, 'index'])->name('qr.index');
    Route::put('qr/{qrCode}/toggle', [QrCodeController::class, 'toggle'])
        ->middleware('throttle:admin-writes')
        ->name('qr.toggle');
    Route::get('{event}', [EventController::class, 'show'])->name('show');
});

require __DIR__.'/settings.php';
require __DIR__.'/maintenance.php';

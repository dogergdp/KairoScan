<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Services\ActivityLogger;
use App\Services\LiveDashboardService;
use App\Services\TicketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class TicketController extends Controller
{
    /**
     * Resolve a typed ticket code or scanned encrypted QR payload and redirect to the unified ticket interface.
     */
    public function lookup(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:2048'],
        ]);

        if (TicketService::looksLikeEncryptedQr($validated['code'])) {
            return back()->withErrors([
                'code' => 'Digital pass QRs can only be scanned by authorized event staff. Enter your 8-character pass code to open your pass.',
            ]);
        }

        $result = TicketService::decipher($validated['code'], allowEncryptedQr: false);

        if (! $result) {
            return back()->withErrors([
                'code' => 'Pass code not found. Please double-check your 8-character code and try again.',
            ]);
        }

        return redirect()->route('tickets.pass', [
            'token' => $result['attendee']->ensurePassToken(),
        ]);
    }

    /**
     * Backward-compatible ticket code URL -> redirects to the opaque /pass/{token} URL
     * so the guest's pass code is never exposed in the browser address bar.
     */
    public function show(Request $request, string $code): RedirectResponse
    {
        $normalized = TicketService::normalizeTicketCode($code);

        $attendee = Attendee::query()
            ->where('ticket_code', $normalized)
            ->first();

        if (! $attendee) {
            return redirect()->route('scan')->withErrors([
                'code' => 'Pass code not found. Please check your pass code and try again.',
            ]);
        }

        $params = ['token' => $attendee->ensurePassToken()];
        if ($request->boolean('checkin')) {
            $params['checkin'] = 1;
        }
        if ($request->boolean('registered')) {
            $params['registered'] = 1;
        }

        return redirect()->route('tickets.pass', $params);
    }

    /**
     * Unified Ticket Interface — served at an opaque URL (/pass/{token}) that hides the pass code.
     */
    public function showByToken(Request $request, string $token): Response|RedirectResponse
    {
        $attendee = Attendee::query()
            ->with('event')
            ->where('pass_token', $token)
            ->first();

        if (! $attendee) {
            return redirect()->route('scan')->withErrors([
                'code' => 'Event pass not found. Please enter your 8-character pass code to open your pass.',
            ]);
        }

        $user = $request->user();
        $canManageTicket = (bool) ($user?->isAdmin() && $user->canAccessEvent($attendee->event));
        $eventFinished = (bool) ($attendee->event?->is_finished ?? false);

        return Inertia::render('tickets/show', [
            'ticket' => TicketService::serializeTicket($attendee, ! $eventFinished),
            'fromCheckin' => $request->boolean('checkin'),
            'hasVerifiedCheckinSession' => $this->hasVerifiedCheckinSession($request, (int) $attendee->event_id),
            'justRegistered' => $request->boolean('registered'),
            'isAdmin' => $canManageTicket,
        ]);
    }

    /**
     * Public account-less guest registration form for an event.
     */
    public function showRegister(Request $request, Event $event): Response
    {
        $shareImage = $event->banner_url;

        return Inertia::render('tickets/register', [
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->date,
                'start_time' => $event->start_time,
                'end_time' => $event->end_time,
                'location' => $event->location,
                'description' => $event->description,
                'banner_image' => $event->banner_image,
                'banner_url' => $event->banner_url,
                'is_finished' => (bool) $event->is_finished,
                'is_ongoing' => (bool) $event->is_ongoing,
                'checkin_mode' => $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                'allow_self_registration' => (bool) ($event->allow_self_registration ?? true),
            ],
            'isWalkIn' => $request->boolean('walk_in'),
            'qrToken' => $request->query('qr_token') ? (string) $request->query('qr_token') : null,
            'shareImage' => $shareImage,
        ]);
    }

    /**
     * Register a guest without creating a persistent User account, issuing a temporary event ticket.
     */
    public function register(Request $request, Event $event): RedirectResponse
    {
        if ($event->is_finished) {
            return back()->withErrors([
                'event' => 'This event has already ended and is no longer accepting registrations.',
            ]);
        }

        if (! ($event->allow_self_registration ?? true)) {
            return back()->withErrors([
                'event' => 'Self-registration is closed for this invite-only event. Please contact the organizer.',
            ]);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'contact_number' => ['required', 'string', 'max:32'],
            'email' => ['required', 'email', 'max:255'],
            'is_walk_in' => ['nullable', 'boolean'],
            'qr_token' => ['nullable', 'string', 'max:64'],
            'data_privacy_consent' => ['accepted'],
        ]);

        $contact = trim($validated['contact_number']);
        $email = strtolower(trim($validated['email']));
        $firstName = trim($validated['first_name']);
        $lastName = trim($validated['last_name']);

        $lockKey = sprintf(
            'ticket-register:%d:%s',
            $event->id,
            sha1(strtolower($firstName).'|'.strtolower($lastName).'|'.$contact),
        );

        [$attendee, $wasExisting] = Cache::lock($lockKey, 10)->block(5, function () use ($event, $contact, $email, $firstName, $lastName, $validated): array {
            $existing = Attendee::query()
                ->where('event_id', $event->id)
                ->where('contact_number', $contact)
                ->whereRaw('LOWER(first_name) = ?', [strtolower($firstName)])
                ->whereRaw('LOWER(last_name) = ?', [strtolower($lastName)])
                ->first();

            if ($existing) {
                return [$existing, true];
            }

            $created = Attendee::query()->create([
                'user_id' => null,
                'event_id' => $event->id,
                'ticket_code' => TicketService::generateTicketCode(),
                'ticket_expires_at' => TicketService::defaultExpirationForEvent($event),
                'first_name' => $firstName,
                'last_name' => $lastName,
                'contact_number' => $contact,
                'email' => $email,
                'is_walk_in' => (bool) ($validated['is_walk_in'] ?? false),
                'is_paid' => ! (bool) $event->is_paid,
                'is_attended' => false,
                'data_privacy_consent' => true,
            ]);

            return [$created, false];
        });

        if ($wasExisting) {
            if (
                ($event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET) === Event::CHECKIN_MODE_CODE_ENTRY
                && ! empty($validated['qr_token'])
            ) {
                return redirect()
                    ->route('qr.view', ['token' => $validated['qr_token']])
                    ->with('issued_passcode', $attendee->ticket_code)
                    ->with('success', "You're already registered! Your pass code is {$attendee->ticket_code}. Enter it below to confirm your attendance.");
            }

            return redirect()
                ->route('tickets.pass', ['token' => $attendee->ensurePassToken()])
                ->with('success', 'You already have an event pass for this event.');
        }

        ActivityLogger::log(
            action: 'ticket_registered',
            description: sprintf(
                'Issued pass %s for %s %s (%s)',
                $attendee->ticket_code,
                $firstName,
                $lastName,
                $event->name
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('event_rsvp', $event->id);

        if (
            ($event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET) === Event::CHECKIN_MODE_CODE_ENTRY
            && ! empty($validated['qr_token'])
        ) {
            return redirect()
                ->route('qr.view', ['token' => $validated['qr_token']])
                ->with('issued_passcode', $attendee->ticket_code)
                ->with('success', "You're registered! Your pass code is {$attendee->ticket_code}. Enter it below to confirm your attendance.");
        }

        return redirect()
            ->route('tickets.pass', ['token' => $attendee->ensurePassToken(), 'registered' => 1])
            ->with('issued_passcode', $attendee->ticket_code)
            ->with('success', 'You are registered! Save your digital event pass below.');
    }

    /**
     * Guest self-check-in via opaque /pass/{token}/checkin URL.
     */
    public function selfCheckInByToken(Request $request, string $token): RedirectResponse
    {
        $attendee = Attendee::query()
            ->with('event')
            ->where('pass_token', $token)
            ->firstOrFail();

        return $this->performSelfCheckIn($request, $attendee);
    }

    /**
     * Guest self-check-in on the unified ticket screen (legacy /ticket/{code}/checkin fallback).
     */
    public function selfCheckIn(Request $request, string $code): RedirectResponse
    {
        $normalized = TicketService::normalizeTicketCode($code);

        $attendee = Attendee::query()
            ->with('event')
            ->where('ticket_code', $normalized)
            ->firstOrFail();

        return $this->performSelfCheckIn($request, $attendee);
    }

    private function performSelfCheckIn(Request $request, Attendee $attendee): RedirectResponse
    {
        $event = $attendee->event;

        if (($event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET) !== Event::CHECKIN_MODE_CODE_ENTRY) {
            $modeMessage = ($event->checkin_mode ?? null) === Event::CHECKIN_MODE_MANUAL_ONLY
                ? 'This event uses manual check-in only. Please check in directly with event staff.'
                : 'This event uses QR Ticket scanning at the entrance. Please present your QR ticket image to event staff.';

            return back()->withErrors([
                'checkin' => $modeMessage,
            ]);
        }

        if ($event->is_finished) {
            return back()->withErrors([
                'checkin' => 'This event has already ended and is no longer accepting check-ins.',
            ]);
        }

        if (! $this->hasVerifiedCheckinSession($request, (int) $event->id)) {
            return back()->withErrors([
                'checkin' => 'Please scan the Event Attendance QR code at the venue entrance and enter your pass code to check in.',
            ]);
        }

        if ($attendee->isTicketExpired()) {
            return back()->withErrors([
                'checkin' => 'This event pass has expired.',
            ]);
        }

        if ($attendee->is_attended) {
            return back()->with('success', 'You are already checked in.');
        }

        if ($event->is_paid && ! $attendee->is_paid) {
            return back()->withErrors([
                'checkin' => 'Payment is required before check-in. Please visit the payment desk.',
            ]);
        }

        $request->validate([
            'data_privacy_consent' => ['accepted'],
        ]);

        $attendee->update([
            'is_attended' => true,
            'attended_time' => now(),
            'data_privacy_consent' => true,
        ]);

        ActivityLogger::log(
            action: 'ticket_self_checkin',
            description: sprintf(
                'Guest %s checked in via code %s for event: %s',
                $attendee->guest_full_name,
                $attendee->ticket_code,
                $event->name
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('attendance_confirmed', $event->id);

        return back()->with('success', 'Check-in confirmed! Welcome to '.$event->name.'.');
    }

    /**
     * Admin built-in Website QR Ticket Scanner page.
     */
    public function scanner(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->canMarkAttendance(), 403);

        $events = Event::query()
            ->accessibleBy($user)
            ->where('is_finished', false)
            ->where(function ($q) {
                $q->whereNull('checkin_mode')
                    ->orWhere('checkin_mode', Event::CHECKIN_MODE_QR_TICKET);
            })
            ->orderByDesc('is_ongoing')
            ->orderBy('date')
            ->get(['id', 'name', 'date', 'location', 'is_ongoing', 'checkin_mode']);

        return Inertia::render('admin/scanner', [
            'events' => $events,
            'selectedEventId' => $request->query('event_id') ? (int) $request->query('event_id') : null,
        ]);
    }

    /**
     * Decipher an encrypted QR ticket payload (EVQR1:...) or ticket code for the Admin Scanner.
     */
    public function decipher(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user?->canMarkAttendance(), 403);

        $validated = $request->validate([
            'payload' => ['required', 'string', 'max:2048'],
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
        ]);

        $result = TicketService::decipher($validated['payload']);

        if (! $result) {
            return response()->json([
                'found' => false,
                'message' => 'Unrecognized or tampered QR ticket. Only tickets generated by this website can be deciphered.',
            ], 404);
        }

        /** @var Attendee $attendee */
        $attendee = $result['attendee'];

        if (! $user->canAccessEvent($attendee->event)) {
            return response()->json([
                'found' => false,
                'message' => 'You do not have permission to scan passes for this event.',
            ], 403);
        }

        if (! empty($validated['event_id']) && (int) $attendee->event_id !== (int) $validated['event_id']) {
            return response()->json([
                'found' => false,
                'message' => sprintf(
                    'This ticket belongs to "%s", not the currently selected event.',
                    $attendee->event?->name ?? 'another event'
                ),
            ], 422);
        }

        $eventCheckinMode = $attendee->event?->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET;
        if ($eventCheckinMode !== Event::CHECKIN_MODE_QR_TICKET) {
            $modeMessage = $eventCheckinMode === Event::CHECKIN_MODE_MANUAL_ONLY
                ? sprintf(
                    '"%s" allows manual check-in only. Please update attendance from the Event Passes list.',
                    $attendee->event?->name ?? 'This event'
                )
                : sprintf(
                    '"%s" uses Event QR + Pass Code check-in rather than the Admin QR Scanner.',
                    $attendee->event?->name ?? 'This event'
                );

            return response()->json([
                'found' => false,
                'message' => $modeMessage,
            ], 422);
        }

        return response()->json([
            'found' => true,
            'source' => $result['source'],
            'expired' => $result['expired'],
            'ticket' => TicketService::serializeTicket($attendee, false),
        ]);
    }

    /**
     * Admin quick check-in from the Website Scanner or unified ticket page.
     */
    public function adminCheckIn(Request $request, Attendee $attendee): JsonResponse|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user?->canMarkAttendance(), 403);

        $attendee->loadMissing('event');
        abort_unless($user->canAccessEvent($attendee->event), 403, 'You do not have permission to manage check-in for this event.');

        $eventCheckinMode = $attendee->event?->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET;
        if ($request->expectsJson() && $eventCheckinMode !== Event::CHECKIN_MODE_QR_TICKET) {
            $modeMessage = $eventCheckinMode === Event::CHECKIN_MODE_MANUAL_ONLY
                ? 'This event allows manual check-in only. Please update attendance from the Event Passes list.'
                : 'This event uses Event QR + Pass Code self check-in rather than the Admin QR Scanner.';

            return response()->json([
                'ok' => false,
                'message' => $modeMessage,
                'ticket' => TicketService::serializeTicket($attendee, false),
            ], 422);
        }

        $validated = $request->validate([
            'is_attended' => ['sometimes', 'boolean'],
            'mark_paid' => ['sometimes', 'boolean'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'payment_type' => ['nullable', 'string', 'max:50'],
            'payment_remarks' => ['nullable', 'string', 'max:255'],
        ]);

        $targetAttended = array_key_exists('is_attended', $validated)
            ? (bool) $validated['is_attended']
            : true;

        if (! $targetAttended && $user->isScannerOnly()) {
            abort(403, 'Scanner accounts can only confirm check-in.');
        }

        if (! empty($validated['mark_paid'])) {
            abort_unless($user->canManagePayments(), 403, 'Only payment admins can record payments.');

            $attendee->is_paid = true;
            $attendee->amount_paid = $validated['amount_paid'] ?? TicketService::calculateDueAmount($attendee);
            $attendee->payment_type = $validated['payment_type'] ?? $attendee->payment_type;
            $attendee->payment_remarks = $validated['payment_remarks'] ?? $attendee->payment_remarks;
        }

        if (
            $targetAttended
            && (bool) ($attendee->event?->is_paid ?? false)
            && ! $attendee->is_paid
            && ! $user->canOverrideUnpaidCheckIn()
        ) {
            if ($request->expectsJson()) {
                return response()->json([
                    'ok' => false,
                    'message' => 'Payment is required before checking in this attendee. Only a Super Admin or Admin can override this.',
                    'ticket' => TicketService::serializeTicket($attendee, false),
                ], 403);
            }

            return back()->withErrors([
                'checkin' => 'Payment is required before checking in this attendee. Only a Super Admin or Admin can override this.',
            ]);
        }

        $attendee->is_attended = $targetAttended;
        $attendee->attended_time = $targetAttended ? now() : null;
        $attendee->save();

        ActivityLogger::log(
            action: 'admin_ticket_checkin',
            description: sprintf(
                '%s ticket %s (%s) for event: %s',
                $targetAttended ? 'Checked in' : 'Reverted check-in for',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $attendee->event?->name ?? 'Unknown event'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $user->id,
            eventId: $attendee->event_id,
        );

        LiveDashboardService::notify('attendance_confirmed', $attendee->event_id);

        if ($request->expectsJson()) {
            return response()->json([
                'ok' => true,
                'message' => $targetAttended ? 'Attendee checked in successfully.' : 'Check-in reverted.',
                'ticket' => TicketService::serializeTicket($attendee->fresh('event'), false),
            ]);
        }

        return back()->with('success', $targetAttended ? 'Attendee checked in successfully.' : 'Check-in reverted.');
    }

    /**
     * Admin quick payment update from the Website Scanner or unified ticket page.
     */
    public function adminMarkPaid(Request $request, Attendee $attendee): JsonResponse|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'Only payment admins can modify payment status.');

        $attendee->loadMissing('event');
        abort_unless($user->canAccessEvent($attendee->event), 403, 'You do not have permission to modify payment for this event.');

        $validated = $request->validate([
            'is_paid' => ['required', 'boolean'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'payment_type' => ['nullable', 'string', 'max:50'],
            'payment_remarks' => ['nullable', 'string', 'max:255'],
        ]);

        $isPaid = (bool) $validated['is_paid'];

        $attendee->update([
            'is_paid' => $isPaid,
            'amount_paid' => $isPaid ? ($validated['amount_paid'] ?? $attendee->amount_paid ?? TicketService::calculateDueAmount($attendee)) : null,
            'payment_type' => $validated['payment_type'] ?? $attendee->payment_type,
            'payment_remarks' => $validated['payment_remarks'] ?? $attendee->payment_remarks,
        ]);

        ActivityLogger::log(
            action: 'update_attendee_payment',
            description: sprintf(
                'Marked ticket %s (%s) as %s for event: %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $isPaid ? 'Paid' : 'Unpaid',
                $attendee->event?->name ?? 'Unknown event'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $user->id,
            eventId: $attendee->event_id,
        );

        LiveDashboardService::notify('payment_updated', $attendee->event_id);

        if ($request->expectsJson()) {
            return response()->json([
                'ok' => true,
                'message' => 'Payment status updated.',
                'ticket' => TicketService::serializeTicket($attendee->fresh('event'), false),
            ]);
        }

        return back()->with('success', 'Payment status updated.');
    }

    /**
     * Admin / Super Admin update of a ticket's guest details (name, phone number, email).
     */
    public function adminUpdateDetails(Request $request, Attendee $attendee): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user?->canOverrideUnpaidCheckIn(), 403, 'Only admins and super admins can edit pass details.');

        $attendee->loadMissing('event');
        abort_unless($user->canAccessEvent($attendee->event), 403, 'You do not have permission to edit pass details for this event.');

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'contact_number' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_walk_in' => ['sometimes', 'boolean'],
        ]);

        $updateData = [
            'first_name' => trim($validated['first_name']),
            'last_name' => trim($validated['last_name']),
            'contact_number' => ! empty($validated['contact_number']) ? trim($validated['contact_number']) : null,
            'email' => ! empty($validated['email']) ? strtolower(trim($validated['email'])) : null,
        ];

        if (array_key_exists('is_walk_in', $validated)) {
            $updateData['is_walk_in'] = (bool) $validated['is_walk_in'];
        }

        $attendee->update($updateData);

        ActivityLogger::log(
            action: 'update_ticket_details',
            description: sprintf(
                'Updated guest details for pass %s (%s) in event: %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $attendee->event?->name ?? 'Unknown event'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $user->id,
            eventId: $attendee->event_id,
        );

        LiveDashboardService::notify('attendee_updated', $attendee->event_id);

        return back()->with('success', 'Guest details updated.');
    }

    private function hasVerifiedCheckinSession(Request $request, int $eventId): bool
    {
        $verifiedUntil = (int) $request->session()->get("qr_checkin_verified.{$eventId}", 0);

        return $verifiedUntil >= now()->timestamp;
    }
}

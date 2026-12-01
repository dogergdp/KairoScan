<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\QrCode;
use App\Services\ActivityLogger;
use App\Services\TicketService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class QrCodeController extends Controller
{
    /**
     * Show all QR codes across all events (admin only)
     */
    public function listAll(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'You do not have permission to access this page.');

        $showFinished = $request->query('show_finished', '0') === '1';

        $qrCodes = QrCode::query()->with('event')
            ->whereHas('event', function (Builder $eventQuery) use ($user, $showFinished) {
                $eventQuery->accessibleBy($user);
                if (! $showFinished) {
                    $eventQuery->where('is_finished', false);
                }
            })
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(fn (QrCode $qr) => [
                'id' => $qr->id,
                'name' => $qr->name,
                'purpose' => $qr->purpose,
                'is_active' => $qr->is_active,
                'expires_at' => $qr->expires_at?->format('Y-m-d H:i'),
                'token' => $qr->token,
                'created_at' => $qr->created_at->format('Y-m-d H:i'),
                'is_valid' => $qr->isValid(),
                'event' => [
                    'id' => $qr->event->id,
                    'name' => $qr->event->name,
                    'is_finished' => $qr->event->is_finished,
                    'checkin_mode' => $qr->event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                ],
            ]);

        $events = Event::query()->accessibleBy($user)->orderBy('name')->get(['id', 'name']);

        return Inertia::render('qr/index', [
            'qrCodes' => $qrCodes,
            'events' => $events,
            'showFinished' => $showFinished,
        ]);
    }

    /**
     * Show QR code management page for an event
     */
    public function index(Request $request, Event $event): Response
    {
        abort_unless($request->user()?->canAccessEvent($event), 403, 'You do not have permission to view QR codes for this event.');
        $qrCodes = $event->qrCodes()
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(fn (QrCode $qr) => [
                'id' => $qr->id,
                'name' => $qr->name,
                'purpose' => $qr->purpose,
                'is_active' => $qr->is_active,
                'expires_at' => $qr->expires_at?->format('Y-m-d H:i'),
                'token' => $qr->token,
                'created_at' => $qr->created_at->format('Y-m-d H:i'),
                'is_valid' => $qr->isValid(),
                'qr_url' => $qr->getQrUrl(),
            ]);

        return Inertia::render('qr/manage', [
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'checkin_mode' => $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
            ],
            'qrCodes' => $qrCodes,
        ]);
    }

    /**
     * Toggle QR code active status
     */
    public function toggle(Request $request, QrCode $qrCode): RedirectResponse
    {
        $qrCode->loadMissing('event');
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($qrCode->event), 403);
        $qrCode->update(['is_active' => ! $qrCode->is_active]);

        $action = $qrCode->is_active ? 'activate_qr' : 'deactivate_qr';
        $eventName = $qrCode->event?->name ?? 'Unknown event';
        $qrName = $qrCode->name ?? 'QR Code';

        ActivityLogger::log(
            action: $action,
            description: sprintf('%s %s for event: %s', $qrCode->is_active ? 'Activated' : 'Deactivated', $qrName, $eventName),
            targetType: 'QrCode',
            targetId: $qrCode->id,
            userId: $request->user()?->id,
            eventId: $qrCode->event_id,
        );

        return redirect()->back()->with('success', 'QR code status updated.');
    }

    /**
     * Delete a QR code
     */
    public function destroy(Request $request, QrCode $qrCode): RedirectResponse
    {
        $qrCode->loadMissing('event');
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($qrCode->event), 403, 'You do not have permission to delete this QR code.');

        $qrCode->delete();

        return redirect()->back()->with('success', 'QR code deleted successfully.');
    }

    /**
     * Public Event QR landing endpoint (pre-registration OR code-based attendance check-in).
     * Guests never need to log in or create accounts.
     */
    public function view(string $token, Request $request): Response|RedirectResponse
    {
        $qrCode = QrCode::query()->with('event')->where('token', $token)->firstOrFail();

        if ($request->query('view') === '1') {
            return $this->showQRViewer($qrCode);
        }

        if (! $qrCode->isValid() || $qrCode->event->is_finished) {
            return Inertia::render('qr/display', [
                'qrCode' => [
                    'id' => $qrCode->id,
                    'name' => $qrCode->name,
                    'type' => $qrCode->expires_at ? 'timed' : 'static',
                    'is_active' => false,
                    'expires_at' => $qrCode->expires_at?->toIso8601String(),
                    'valid' => false,
                    'event' => [
                        'id' => $qrCode->event->id,
                        'name' => $qrCode->event->name,
                        'description' => $qrCode->event->description,
                        'date' => $qrCode->event->date,
                        'location' => $qrCode->event->location,
                    ],
                ],
                'token' => $token,
            ]);
        }

        $event = $qrCode->event;
        $shareImage = $event->banner_url;

        if ($qrCode->purpose === 'pre-registration') {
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
                'isWalkIn' => false,
                'shareImage' => $shareImage,
            ]);
        }

        if ($qrCode->purpose !== 'pre-registration' && ($event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET) !== Event::CHECKIN_MODE_CODE_ENTRY) {
            return Inertia::render('qr/display', [
                'qrCode' => [
                    'id' => $qrCode->id,
                    'name' => $qrCode->name,
                    'type' => $qrCode->expires_at ? 'timed' : 'static',
                    'is_active' => false,
                    'expires_at' => $qrCode->expires_at?->toIso8601String(),
                    'valid' => false,
                    'event' => [
                        'id' => $event->id,
                        'name' => $event->name,
                        'description' => $event->description,
                        'date' => $event->date,
                        'location' => $event->location,
                    ],
                ],
                'token' => $token,
            ]);
        }

        // Attendance QR -> render special code entry page which redirects to the unified ticket interface
        return Inertia::render('tickets/code-entry', [
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->date,
                'start_time' => $event->start_time,
                'end_time' => $event->end_time,
                'location' => $event->location,
                'checkin_mode' => $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                'allow_self_registration' => (bool) ($event->allow_self_registration ?? true),
            ],
            'qrToken' => $token,
            'qrName' => $qrCode->name,
        ]);
    }

    /**
     * Verify a special ticket code entered after scanning an Event Attendance QR
     * and redirect to the unified ticket interface.
     */
    public function verifyCode(Request $request, string $token): RedirectResponse
    {
        $qrCode = QrCode::query()->with('event')->where('token', $token)->firstOrFail();

        if (! $qrCode->isValid() || $qrCode->event->is_finished) {
            return back()->withErrors([
                'code' => 'This check-in QR code is currently inactive or the event has ended.',
            ]);
        }

        if (($qrCode->event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET) !== Event::CHECKIN_MODE_CODE_ENTRY) {
            return back()->withErrors([
                'code' => 'Code-based self check-in is not enabled for this event.',
            ]);
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:64'],
        ]);

        $normalized = TicketService::normalizeTicketCode($validated['code']);

        $attendee = Attendee::query()
            ->where('event_id', $qrCode->event_id)
            ->where('ticket_code', $normalized)
            ->first();

        if (! $attendee) {
            return back()->withErrors([
                'code' => 'Ticket code not found for this event. Please check your code or register as a walk-in.',
            ]);
        }

        $request->session()->put(
            "qr_checkin_verified.{$qrCode->event_id}",
            now()->addMinutes(30)->timestamp,
        );

        return redirect()->route('tickets.pass', [
            'token' => $attendee->ensurePassToken(),
            'checkin' => 1,
        ]);
    }

    /**
     * Admin view QR code (for download/display purposes)
     */
    public function adminView(Request $request, QrCode $qrCode): Response
    {
        $qrCode->loadMissing('event');
        abort_unless($request->user()?->canAccessEvent($qrCode->event), 403, 'You do not have permission to view this QR code.');

        return $this->showQRViewer($qrCode);
    }

    private function showQRViewer(QrCode $qrCode): Response
    {
        return Inertia::render('qr/viewer', [
            'qrCode' => [
                'id' => $qrCode->id,
                'name' => $qrCode->name,
                'token' => $qrCode->token,
                'code' => $qrCode->code,
                'event' => [
                    'id' => $qrCode->event->id,
                    'name' => $qrCode->event->name,
                    'banner_image' => $qrCode->event->banner_image,
                    'banner_url' => $qrCode->event->banner_url,
                ],
            ],
        ]);
    }
}

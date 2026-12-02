<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendee;
use App\Models\Event;
use App\Services\ActivityLogger;
use App\Services\DemoGuard;
use App\Services\LiveDashboardService;
use App\Services\TicketService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AttendeeController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->canMarkAttendance(), 403, 'Unauthorized. Only admins can access this area.');

        $search = trim((string) $request->query('search', ''));
        $eventId = $request->query('event_id');
        $user = $request->user();

        $accessibleEventIds = Event::query()->accessibleBy($user)->pluck('id')->all();

        $attendees = Attendee::query()
            ->with(['event:id,name,date', 'user:id,first_name,last_name,contact_number'])
            ->whereIn('event_id', $accessibleEventIds)
            ->when($eventId, fn ($q) => $q->where('event_id', (int) $eventId))
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('contact_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('ticket_code', 'like', "%{$search}%");
                });
            })
            ->orderBy('created_at', 'desc')
            ->paginate(12)
            ->withQueryString()
            ->through(fn (Attendee $attendee) => [
                'id' => $attendee->id,
                'ticket_code' => $attendee->ticket_code,
                'first_name' => $attendee->guest_first_name,
                'last_name' => $attendee->guest_last_name,
                'contact_number' => $attendee->guest_contact_number,
                'email' => $attendee->email,
                'is_attended' => (bool) $attendee->is_attended,
                'is_paid' => (bool) $attendee->is_paid,
                'amount_paid' => $attendee->amount_paid,
                'attended_time' => $attendee->attended_time,
                'created_at' => $attendee->created_at,
                'event' => $attendee->event ? [
                    'id' => $attendee->event->id,
                    'name' => $attendee->event->name,
                    'date' => $attendee->event->date,
                ] : null,
            ]);

        return Inertia::render('admin/attendees', [
            'attendees' => $attendees,
            'events' => Event::query()
                ->accessibleBy($user)
                ->orderByDesc('date')
                ->orderBy('start_time')
                ->get(['id', 'name', 'date']),
            'filters' => [
                'search' => $search,
                'event_id' => $eventId ? (string) $eventId : '',
            ],
        ]);
    }

    /**
     * Issue a temporary per-event ticket directly (no persistent User account created).
     */
    public function store(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Unauthorized. Only admins can add guests.');
        }

        $validated = $request->validate([
            'event_id' => ['required', 'exists:events,id'],
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'contact_number' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_attended' => ['sometimes', 'boolean'],
            'is_walk_in' => ['sometimes', 'boolean'],
            'is_paid' => ['sometimes', 'boolean'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'payment_type' => ['nullable', 'string', 'max:50'],
            'payment_remarks' => ['nullable', 'string', 'max:255'],
            'redirect_to' => ['nullable', 'string', 'max:255', 'regex:/^\/(?![\/\\\\])/'],
        ]);

        $event = Event::query()->findOrFail($validated['event_id']);
        abort_unless($request->user()->canAccessEvent($event), 403, 'Unauthorized. You do not have permission to add guests to this event.');

        if (DemoGuard::hasReachedGuestLimit($event, 1)) {
            return back()->withErrors([
                'event_id' => sprintf('Demo mode guest limit reached (%d guests per event).', (int) config('demo.max_guests_per_event', 100)),
            ]);
        }
        $isPaidEvent = (bool) $event->is_paid;

        $isPaidValue = $isPaidEvent && (bool) ($validated['is_paid'] ?? false);
        $amountPaidValue = $isPaidEvent ? (float) ($validated['amount_paid'] ?? 0) : 0.0;
        $isModifyingPayment = $isPaidEvent && ($isPaidValue || ($amountPaidValue > 0) || ! empty($validated['payment_type']));

        if ($isModifyingPayment && ! $request->user()->canManagePayments()) {
            abort(403, 'Unauthorized. Only payment admins can modify payment information.');
        }

        $isAttended = (bool) ($validated['is_attended'] ?? false);
        $amountPaid = $isPaidEvent && array_key_exists('amount_paid', $validated) && $validated['amount_paid'] !== null
            ? (float) $validated['amount_paid']
            : null;
        $isPaid = $isPaidValue || ($amountPaid !== null && $amountPaid > 0);

        if ($isAttended && $isPaidEvent && ! $isPaid && ! $request->user()->canOverrideUnpaidCheckIn()) {
            abort(403, 'Unauthorized. Only a Super Admin or Admin can check in an unpaid guest.');
        }

        $attendee = Attendee::query()->create([
            'user_id' => null,
            'event_id' => $event->id,
            'ticket_code' => TicketService::generateTicketCode(),
            'ticket_expires_at' => TicketService::defaultExpirationForEvent($event),
            'first_name' => trim($validated['first_name']),
            'last_name' => trim($validated['last_name']),
            'contact_number' => ! empty($validated['contact_number']) ? trim($validated['contact_number']) : null,
            'email' => ! empty($validated['email']) ? strtolower(trim($validated['email'])) : null,
            'is_attended' => $isAttended,
            'attended_time' => $isAttended ? now() : null,
            'is_walk_in' => (bool) ($validated['is_walk_in'] ?? false),
            'is_paid' => $isPaid,
            'amount_paid' => $isPaidEvent && $isPaid ? $amountPaid : null,
            'payment_type' => $isPaidEvent ? ($validated['payment_type'] ?? null) : null,
            'payment_remarks' => $isPaidEvent ? ($validated['payment_remarks'] ?? null) : null,
            'data_privacy_consent' => false,
        ]);

        ActivityLogger::log(
            action: 'create_attendee',
            description: sprintf(
                'Issued pass %s for %s in event %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $event->name
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $request->user()?->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('attendee_created', $attendee->event_id);

        $message = sprintf('Guest added! Pass code %s issued.', $attendee->ticket_code);
        if (! empty($validated['redirect_to'])) {
            return redirect($validated['redirect_to'])->with('success', $message);
        }

        return redirect()->route('admin.attendees')->with('success', $message);
    }

    public function destroy(Request $request, Attendee $attendee): RedirectResponse
    {
        $attendee->loadMissing(['event:id,name,created_by']);
        abort_unless($request->user()->canManagePayments() && $request->user()->canAccessEvent($attendee->event), 403, 'Unauthorized. Only payment or super admins who own this event can delete tickets.');

        ActivityLogger::log(
            action: 'delete_attendee',
            description: sprintf(
                'Removed ticket %s (%s) from event %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $attendee->event?->name ?? 'Unknown event'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $request->user()?->id,
            eventId: $attendee->event_id,
        );

        LiveDashboardService::notify('attendee_deleted', $attendee->event_id);

        $attendee->delete();

        return back()->with('success', 'Ticket deleted successfully.');
    }

    public function updatePaymentStatus(Request $request, Attendee $attendee): RedirectResponse
    {
        $attendee->loadMissing(['event:id,name,created_by']);
        abort_unless($request->user()->canManagePayments() && $request->user()->canAccessEvent($attendee->event), 403, 'Unauthorized. Only payment admins who own this event can modify payment information.');

        $validated = $request->validate([
            'is_paid' => ['required', 'boolean'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'payment_type' => ['nullable', 'string', 'max:50'],
            'payment_remarks' => ['nullable', 'string', 'max:255'],
        ]);

        $isPaid = (bool) $validated['is_paid'];

        $attendee->update([
            'is_paid' => $isPaid,
            'amount_paid' => $isPaid ? ($validated['amount_paid'] ?? $attendee->amount_paid) : null,
            'payment_type' => $validated['payment_type'] ?? $attendee->payment_type,
            'payment_remarks' => $validated['payment_remarks'] ?? $attendee->payment_remarks,
        ]);

        ActivityLogger::log(
            action: 'update_attendee_payment',
            description: sprintf(
                'Updated payment status for ticket %s (%s) in event %s to %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $attendee->event?->name ?? 'Unknown event',
                $attendee->is_paid ? 'Paid' : 'Unpaid'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $request->user()?->id,
            eventId: $attendee->event_id,
        );

        LiveDashboardService::notify('payment_updated', $attendee->event_id);

        return back()->with('success', 'Payment status updated successfully.');
    }

    public function updateAssignedValues(Request $request, Attendee $attendee): RedirectResponse
    {
        $attendee->loadMissing(['event:id,name,created_by']);
        abort_unless($request->user()->canManagePayments() && $request->user()->canAccessEvent($attendee->event), 403, 'Unauthorized. Only payment or super admins who own this event can modify assigned values.');

        $validated = $request->validate([
            'assigned_values' => ['nullable', 'array'],
            'family_color' => ['nullable', Rule::in(['blue', 'green', 'red', 'yellow', 'none'])],
        ]);

        $existingAssignedValues = is_array($attendee->assigned_values) ? $attendee->assigned_values : [];
        $incomingAssignedValues = $validated['assigned_values'] ?? [];

        if (array_key_exists('family_color', $validated)) {
            $incomingAssignedValues['family_color'] = ($validated['family_color'] === 'none')
                ? null
                : $validated['family_color'];
        }

        $attendee->loadMissing(['event:id,name']);
        $attendee->update([
            'assigned_values' => array_merge($existingAssignedValues, $incomingAssignedValues),
        ]);

        ActivityLogger::log(
            action: 'update_attendee_assigned_values',
            description: sprintf(
                'Updated team color for ticket %s (%s) in event %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $attendee->event?->name ?? 'Unknown event'
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $request->user()?->id,
            eventId: $attendee->event_id,
        );

        return back()->with('success', 'Assigned values updated successfully.');
    }
}

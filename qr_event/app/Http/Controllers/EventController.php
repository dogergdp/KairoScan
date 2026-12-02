<?php

namespace App\Http\Controllers;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\QrCode;
use App\Services\ActivityLogger;
use App\Services\DemoGuard;
use App\Services\LiveDashboardService;
use App\Services\TicketService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class EventController extends Controller
{
    public function index(Request $request): InertiaResponse
    {
        $user = $request->user();
        $events = Event::query()
            ->accessibleBy($user)
            ->with('creator:id,first_name,last_name')
            ->withCount([
                'attendees',
                'attendees as attended_count' => fn ($q) => $q->where('is_attended', true),
            ])
            ->orderBy('date')
            ->orderBy('start_time')
            ->get([
                'id',
                'name',
                'date',
                'start_time',
                'end_time',
                'description',
                'location',
                'banner_image',
                'is_finished',
                'is_ongoing',
                'checkin_mode',
                'created_by',
            ]);

        return Inertia::render('events/index', [
            'events' => $events,
        ]);
    }

    public function show(Request $request, Event $event): InertiaResponse
    {
        abort_unless($request->user()?->canAccessEvent($event), 403, 'You do not have permission to view this event.');

        $event->load(['qrCodes' => fn ($q) => $q->orderBy('purpose'), 'creator:id,first_name,last_name']);

        $ticketCount = $event->attendees()->count();
        $checkedInCount = $event->attendees()->where('is_attended', true)->count();
        $paidCount = $event->attendees()->where('is_paid', true)->count();

        return Inertia::render('events/show', [
            'event' => $event,
            'eventStats' => [
                'total_tickets' => $ticketCount,
                'checked_in' => $checkedInCount,
                'paid' => $paidCount,
            ],
        ]);
    }

    public function showAttendees(Request $request, Event $event): InertiaResponse
    {
        abort_unless($request->user()?->canAccessEvent($event), 403, 'You do not have permission to view attendees for this event.');

        $perPage = 10;
        $query = $this->buildAttendeeQuery($event, $request);
        $attendeesPage = $query->paginate($perPage)->withQueryString();

        if ($attendeesPage->isEmpty() && $attendeesPage->currentPage() > $attendeesPage->lastPage()) {
            $attendeesPage = $this->buildAttendeeQuery($event, $request)
                ->paginate($perPage, ['*'], 'page', $attendeesPage->lastPage())
                ->withQueryString();
        }

        $attendeesPage->through(fn (Attendee $attendee) => $this->transformAttendee($attendee));

        return Inertia::render('events/attendees-admin', [
            'event' => $event,
            'attendees' => $attendeesPage,
            'reportEvents' => $this->buildPerformanceEvents($event),
            'filters' => [
                'status' => $request->query('status', 'rsvp'),
                'paid' => $request->query('paid') ?? 'all',
                'walk_in' => $request->query('walk_in') ?? 'all',
                'search' => trim((string) $request->query('search', '')),
            ],
        ]);
    }

    public function updateCheckinMode(Request $request, Event $event): RedirectResponse
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'You do not have permission to update check-in settings.');

        return back()->withErrors([
            'checkin_mode' => 'Check-in method cannot be changed after event creation.',
        ]);
    }

    public function exportAttendees(Request $request, Event $event): JsonResponse
    {
        abort_unless($request->user()?->canAccessEvent($event), 403, 'You do not have permission to export attendees for this event.');

        $filtered = $this->buildAttendeeQuery($event, $request)
            ->limit(2000)
            ->get()
            ->map(fn (Attendee $attendee) => $this->transformAttendee($attendee))
            ->values();

        return response()->json(['data' => $filtered]);
    }

    public function qrDisplay(Request $request, Event $event): InertiaResponse
    {
        abort_unless($request->user()?->canAccessEvent($event), 403, 'You do not have permission to view QR codes for this event.');

        return Inertia::render('qr-display', [
            'event' => $event,
        ]);
    }

    public function liveCounter(Request $request, Event $event): InertiaResponse
    {
        $user = $request->user();
        abort_unless($user?->canAccessEvent($event), 403, 'You do not have permission to view the live counter for this event.');

        $totalRegistered = $event->attendees()->count();
        $totalAttended = $event->attendees()->where('is_attended', true)->count();

        $accessibleEvents = Event::query()
            ->accessibleBy($user)
            ->orderByDesc('is_ongoing')
            ->orderByDesc('date')
            ->get(['id', 'name', 'is_ongoing', 'is_finished']);

        return Inertia::render('events/live-counter', [
            'event' => [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->date,
                'start_time' => $event->start_time,
                'end_time' => $event->end_time,
                'location' => $event->location,
                'is_ongoing' => (bool) $event->is_ongoing,
                'is_finished' => (bool) $event->is_finished,
            ],
            'stats' => [
                'total_registered' => $totalRegistered,
                'total_attended' => $totalAttended,
            ],
            'accessibleEvents' => $accessibleEvents,
        ]);
    }

    public function create(Request $request): InertiaResponse
    {
        abort_unless($request->user()?->canCreateEvents(), 403, 'Only admins and super admins can create events.');

        return Inertia::render('events/create');
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->canCreateEvents(), 403, 'Only admins and super admins can create events.');

        if (DemoGuard::hasReachedEventLimit()) {
            return back()->withErrors([
                'name' => sprintf('Demo mode limit reached (max %d events). Please delete an existing demo event or wait for the automatic reset.', (int) config('demo.max_events', 10)),
            ])->withInput();
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:128'],
            'date' => ['nullable', 'date', 'after_or_equal:today'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'description' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:255'],
            'banner_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'ministry_id' => ['nullable', 'exists:ministries,id'],
            'checkin_mode' => ['sometimes', Rule::in(Event::checkinModes())],
            'is_paid' => ['sometimes', 'boolean'],
            'allow_self_registration' => ['sometimes', 'boolean'],
            'is_finished' => ['sometimes', 'boolean'],
            'is_ongoing' => ['sometimes', 'boolean'],
        ]);

        if (($validated['is_finished'] ?? false) && ($validated['is_ongoing'] ?? false)) {
            return redirect()->back()->withErrors([
                'status' => 'An event cannot be both finished and ongoing at the same time.',
            ])->withInput();
        }

        $validated['name'] = Str::ucfirst(trim($validated['name']));
        $validated['description'] = isset($validated['description']) ? trim($validated['description']) : '';
        $validated['location'] = ! empty($validated['location']) ? trim($validated['location']) : null;
        $validated['date'] = ! empty($validated['date']) ? $validated['date'] : null;
        $validated['start_time'] = ! empty($validated['start_time']) ? $validated['start_time'] : null;
        $validated['end_time'] = ! empty($validated['end_time']) ? $validated['end_time'] : null;
        $validated['checkin_mode'] = $validated['checkin_mode'] ?? Event::CHECKIN_MODE_QR_TICKET;
        if (Schema::hasColumn('events', 'is_paid')) {
            $validated['is_paid'] = (bool) ($validated['is_paid'] ?? false);
        } else {
            unset($validated['is_paid']);
        }
        if (Schema::hasColumn('events', 'allow_self_registration')) {
            $validated['allow_self_registration'] = array_key_exists('allow_self_registration', $validated)
                ? (bool) $validated['allow_self_registration']
                : true;
        } else {
            unset($validated['allow_self_registration']);
        }

        if ($request->hasFile('banner_image')) {
            if (! DemoGuard::allowsBannerUploads()) {
                return back()->withErrors([
                    'banner_image' => 'Custom banner uploads are disabled in Demo Mode. Leave blank to use the default banner.',
                ])->withInput();
            }

            $validated['banner_image'] = $request->file('banner_image')->store('events', Event::bannerDisk());
        }
        $validated['is_finished'] = $validated['is_finished'] ?? false;
        $validated['is_ongoing'] = $validated['is_ongoing'] ?? false;
        $validated['created_by'] = $request->user()?->id;

        $event = Event::query()->create($validated);

        ActivityLogger::log(
            action: 'create_event',
            description: sprintf('Created event: %s', $event->name),
            targetType: 'Event',
            targetId: $event->id,
            userId: $request->user()?->id,
            eventId: $event->id,
        );

        $preRegExpiresAt = $validated['date']
            ? Carbon::parse($validated['date'].' '.($validated['start_time'] ?: '23:59'))
            : null;
        $attendanceExpiresAt = $validated['date']
            ? Carbon::parse($validated['date'].' '.($validated['end_time'] ?: '23:59'))
            : null;

        $preRegToken = Str::random(32);
        QrCode::query()->create([
            'event_id' => $event->id,
            'name' => 'Guest Registration',
            'purpose' => 'pre-registration',
            'token' => $preRegToken,
            'code' => '/qr/'.$preRegToken,
            'is_active' => (bool) ($validated['allow_self_registration'] ?? true),
            'expires_at' => $preRegExpiresAt,
        ]);

        $attendanceToken = Str::random(32);
        QrCode::query()->create([
            'event_id' => $event->id,
            'name' => 'Code Check-In',
            'purpose' => 'attendance',
            'token' => $attendanceToken,
            'code' => '/qr/'.$attendanceToken,
            'is_active' => $validated['checkin_mode'] === Event::CHECKIN_MODE_CODE_ENTRY,
            'expires_at' => $attendanceExpiresAt,
        ]);

        LiveDashboardService::notify('event_created', $event->id);

        return redirect()->route('events.show', $event->id);
    }

    public function edit(Request $request, Event $event): InertiaResponse
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'You do not have permission to edit this event.');

        return Inertia::render('events/edit', [
            'event' => $event,
        ]);
    }

    public function update(Request $request, Event $event): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments() && $user?->canAccessEvent($event), 403, 'You do not have permission to edit this event.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:128'],
            'date' => ['nullable', 'date'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'description' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:255'],
            'banner_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'ministry_id' => ['nullable', 'exists:ministries,id'],
            'checkin_mode' => ['sometimes', Rule::in(Event::checkinModes())],
            'is_paid' => ['sometimes', 'boolean'],
            'allow_self_registration' => ['sometimes', 'boolean'],
            'is_finished' => ['sometimes', 'boolean'],
            'is_ongoing' => ['sometimes', 'boolean'],
        ]);

        if (($validated['is_finished'] ?? false) && ($validated['is_ongoing'] ?? false)) {
            return redirect()->back()->withErrors([
                'status' => 'An event cannot be both finished and ongoing at the same time.',
            ])->withInput();
        }

        $validated['name'] = Str::ucfirst(trim($validated['name']));
        $validated['description'] = isset($validated['description']) ? trim($validated['description']) : '';
        $validated['location'] = ! empty($validated['location']) ? trim($validated['location']) : null;
        $validated['date'] = ! empty($validated['date']) ? $validated['date'] : null;
        $validated['start_time'] = ! empty($validated['start_time']) ? $validated['start_time'] : null;
        $validated['end_time'] = ! empty($validated['end_time']) ? $validated['end_time'] : null;

        if ($request->hasFile('banner_image')) {
            if (! DemoGuard::allowsBannerUploads()) {
                return back()->withErrors([
                    'banner_image' => 'Custom banner uploads are disabled in Demo Mode.',
                ])->withInput();
            }

            $disk = Event::bannerDisk();
            if ($event->banner_image) {
                Storage::disk($disk)->delete($event->banner_image);
            }
            $validated['banner_image'] = $request->file('banner_image')->store('events', $disk);
        }
        $validated['is_finished'] = $validated['is_finished'] ?? false;
        $validated['is_ongoing'] = $validated['is_ongoing'] ?? false;
        if (Schema::hasColumn('events', 'is_paid')) {
            $validated['is_paid'] = array_key_exists('is_paid', $validated) ? (bool) $validated['is_paid'] : (bool) $event->is_paid;
        } else {
            unset($validated['is_paid']);
        }
        if (Schema::hasColumn('events', 'allow_self_registration')) {
            $validated['allow_self_registration'] = array_key_exists('allow_self_registration', $validated)
                ? (bool) $validated['allow_self_registration']
                : (bool) ($event->allow_self_registration ?? true);
        } else {
            unset($validated['allow_self_registration']);
        }
        if (
            array_key_exists('checkin_mode', $validated)
            && $validated['checkin_mode'] !== ($event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET)
        ) {
            return redirect()->back()->withErrors([
                'checkin_mode' => 'Check-in method cannot be changed after event creation.',
            ])->withInput();
        }
        unset($validated['checkin_mode']);

        $event->update($validated);

        ActivityLogger::log(
            action: 'update_event',
            description: sprintf('Updated event: %s', $event->name),
            targetType: 'Event',
            targetId: $event->id,
            userId: $request->user()?->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('event_updated', $event->id);

        return redirect()->route('events.show', $event->id);
    }

    public function destroy(Request $request, Event $event): RedirectResponse
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'You do not have permission to delete this event.');

        ActivityLogger::log(
            action: 'delete_event',
            description: sprintf('Deleted event: %s', $event->name),
            targetType: 'Event',
            targetId: $event->id,
            userId: $request->user()?->id,
            eventId: $event->id,
            captureIp: true,
        );

        LiveDashboardService::notify('event_deleted', $event->id);

        $event->delete();

        return redirect()->route('events.index');
    }

    public function updateAttendance(Request $request, Event $event, Attendee $attendee): RedirectResponse
    {
        if ($attendee->event_id != $event->id) {
            return back()->withErrors(['error' => 'Ticket not found for this event.']);
        }

        abort_unless($request->user()->canMarkAttendance() && $request->user()->canAccessEvent($event), 403, 'Unauthorized. You do not have permission to update attendance for this event.');

        $validated = $request->validate([
            'is_attended' => ['required', 'boolean'],
        ]);

        $attended = (bool) $validated['is_attended'];

        if (
            $attended
            && (bool) $event->is_paid
            && ! $attendee->is_paid
            && ! $request->user()->canOverrideUnpaidCheckIn()
        ) {
            return back()->withErrors([
                'error' => 'This guest has not paid yet. Only a Super Admin or Admin can confirm check-in for unpaid guests.',
            ]);
        }

        $attendee->update([
            'is_attended' => $attended,
            'attended_time' => $attended ? now() : null,
        ]);

        ActivityLogger::log(
            action: 'update_attendance',
            description: sprintf(
                'Updated attendance for ticket %s (%s) in event %s',
                $attendee->ticket_code,
                $attendee->guest_full_name,
                $event->name,
            ),
            targetType: 'Attendee',
            targetId: $attendee->id,
            userId: $request->user()?->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('attendance_confirmed', $event->id);

        return back()->with('success', 'Attendance updated successfully.');
    }

    private function buildAttendeeQuery(Event $event, Request $request)
    {
        $status = $request->query('status', 'rsvp');
        $isPaid = $request->query('paid');
        $walkIn = $request->query('walk_in');
        $search = trim((string) $request->query('search', ''));

        return $event->attendees()
            ->with('user:id,first_name,last_name,contact_number')
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('contact_number', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('ticket_code', 'like', "%{$search}%");
                });
            })
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->orderBy('id')
            ->when($status === 'rsvp', function ($q) {
                $q->where(function ($sub) {
                    $sub->where('is_attended', false)
                        ->orWhereNull('is_attended');
                });
            })
            ->when($status === 'attendance', fn ($q) => $q->where('is_attended', true))
            ->when($isPaid === 'yes', fn ($q) => $q->where('is_paid', true))
            ->when($isPaid === 'no', fn ($q) => $q->where('is_paid', false))
            ->when($walkIn === 'yes', fn ($q) => $q->where('is_walk_in', true))
            ->when($walkIn === 'no', function ($q) {
                $q->where(function ($sub) {
                    $sub->where('is_walk_in', false)
                        ->orWhereNull('is_walk_in');
                });
            });
    }

    private function buildPerformanceEvents(Event $event): array
    {
        $totalRegistered = $event->attendees()->count();
        $totalAttended = $event->attendees()->where('is_attended', true)->count();

        return [[
            'id' => $event->id,
            'name' => $event->name,
            'date' => $event->date,
            'total_registered' => $totalRegistered,
            'total_attended' => $totalAttended,
            'rsvp' => [],
            'attendees' => [],
        ]];
    }

    private function transformAttendee(Attendee $attendee): array
    {
        return [
            'id' => $attendee->id,
            'ticket_code' => $attendee->ticket_code,
            'ticket_expires_at' => $attendee->ticket_expires_at?->toIso8601String(),
            'is_expired' => $attendee->isTicketExpired(),
            'is_attended' => (bool) $attendee->is_attended,
            'is_paid' => (bool) $attendee->is_paid,
            'is_walk_in' => (bool) $attendee->is_walk_in,
            'amount_paid' => $attendee->amount_paid,
            'payment_type' => $attendee->payment_type,
            'payment_remarks' => $attendee->payment_remarks,
            'attended_time' => $attendee->attended_time,
            'first_name' => $attendee->guest_first_name,
            'last_name' => $attendee->guest_last_name,
            'contact_number' => $attendee->guest_contact_number,
            'email' => $attendee->email,
        ];
    }
}

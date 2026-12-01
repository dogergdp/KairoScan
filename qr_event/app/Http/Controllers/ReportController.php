<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    /**
     * Show event-scoped reports (no cross-event attendee history tracking).
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'You do not have permission to access reports.');

        $accessibleEventIds = Event::query()->accessibleBy($user)->pluck('id');
        $totalEvents = $accessibleEventIds->count();
        $finishedEvents = Event::query()->accessibleBy($user)->where('is_finished', true)->count();
        $totalTickets = Attendee::query()->whereIn('event_id', $accessibleEventIds)->count();
        $totalAttendances = Attendee::query()->whereIn('event_id', $accessibleEventIds)->where('is_attended', true)->count();

        $events = Event::query()
            ->accessibleBy($user)
            ->with('creator:id,first_name,last_name')
            ->withCount([
                'attendees',
                'attendees as attended_count' => fn ($q) => $q->where('is_attended', true),
                'attendees as paid_count' => fn ($q) => $q->where('is_paid', true),
            ])
            ->orderBy('date', 'desc')
            ->get()
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->date,
                'start_time' => $event->start_time,
                'location' => $event->location,
                'checkin_mode' => $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                'is_paid' => (bool) $event->is_paid,
                'owner_name' => $event->creator
                    ? trim($event->creator->first_name.' '.$event->creator->last_name)
                    : null,
                'total_registered' => $event->attendees_count,
                'total_attended' => $event->attended_count,
                'total_paid' => $event->paid_count,
            ]);

        $attendanceStats = [
            'total_events' => $totalEvents,
            'finished_events' => $finishedEvents,
            'total_attendees' => $totalTickets,
            'total_attendances' => $totalAttendances,
            'checkin_rate' => $totalTickets > 0
                ? round(($totalAttendances / $totalTickets) * 100, 1)
                : 0,
        ];

        return Inertia::render('reports/index', [
            'stats' => $attendanceStats,
            'events' => $events,
        ]);
    }

    public function exportEvents(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'You do not have permission to export reports.');

        return response()->streamDownload(function () use ($user) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'ID',
                'Event Name',
                'Date',
                'Start Time',
                'End Time',
                'Location',
                'Check-In Mode',
                'Total Tickets',
                'Total Checked-In',
                'Finished',
                'Created At',
            ]);

            $events = Event::query()
                ->accessibleBy($user)
                ->withCount([
                    'attendees',
                    'attendees as attended_count' => fn ($q) => $q->where('is_attended', true),
                ])->get();

            foreach ($events as $event) {
                fputcsv($handle, self::sanitizeCsvRow([
                    $event->id,
                    $event->name,
                    $event->date,
                    $event->start_time,
                    $event->end_time,
                    $event->location,
                    $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                    $event->attendees_count,
                    $event->attended_count,
                    $event->is_finished ? 'Yes' : 'No',
                    $event->created_at,
                ]));
            }

            fputcsv($handle, []);
            fputcsv($handle, ['Report Generated:', now()->format('Y-m-d H:i:s')]);

            fclose($handle);
        }, 'events-report.csv');
    }

    public function exportAttendanceDetails(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'You do not have permission to export reports.');

        $accessibleEventIds = Event::query()->accessibleBy($user)->pluck('id')->all();

        return response()->streamDownload(function () use ($accessibleEventIds) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'Event Name',
                'Event Date',
                'Ticket Code',
                'First Name',
                'Last Name',
                'Contact Number',
                'Email',
                'Paid',
                'Amount Paid (PHP)',
                'Attended',
                'Attendance Time',
            ]);

            $attendances = Attendee::with('event', 'user')
                ->whereIn('event_id', $accessibleEventIds)
                ->lazyById(500);

            foreach ($attendances as $attendee) {
                fputcsv($handle, self::sanitizeCsvRow([
                    $attendee->event?->name ?? 'N/A',
                    $attendee->event?->date ?? '',
                    $attendee->ticket_code ?? '',
                    $attendee->guest_first_name,
                    $attendee->guest_last_name,
                    $attendee->guest_contact_number,
                    $attendee->email ?? '',
                    $attendee->is_paid ? 'Yes' : 'No',
                    number_format((float) ($attendee->amount_paid ?? 0), 2, '.', ''),
                    $attendee->is_attended ? 'Yes' : 'No',
                    $attendee->attended_time,
                ]));
            }

            fputcsv($handle, []);
            fputcsv($handle, ['Report Generated:', now()->format('Y-m-d H:i:s')]);

            fclose($handle);
        }, 'attendance-details.csv');
    }

    public function exportLogs(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'Only admins can export activity logs.');

        $accessibleEventIds = $user->isSuperAdmin()
            ? []
            : Event::query()->accessibleBy($user)->pluck('id')->all();

        $search = trim((string) $request->query('search', ''));
        $action = trim((string) $request->query('action', ''));
        $days = (int) $request->query('days', 0);

        return response()->streamDownload(function () use ($user, $accessibleEventIds, $search, $action, $days) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'Time',
                'Actor',
                'Action',
                'Target Type',
                'Target ID',
                'IP Address',
                'Description',
            ]);

            $query = ActivityLog::with('user:id,first_name,last_name')
                ->when(! $user->isSuperAdmin(), function ($q) use ($user, $accessibleEventIds) {
                    $q->where(function ($sub) use ($user, $accessibleEventIds) {
                        if ($accessibleEventIds !== []) {
                            $sub->whereIn('event_id', $accessibleEventIds)
                                ->orWhere(function ($own) use ($user) {
                                    $own->whereNull('event_id')->where('user_id', $user->id);
                                });
                        } else {
                            $sub->whereNull('event_id')->where('user_id', $user->id);
                        }
                    });
                });

            if ($action !== '' && $action !== 'all') {
                $query->where('action', $action);
            }

            if ($days > 0) {
                $query->where('created_at', '>=', now()->subDays($days));
            }

            if ($search !== '') {
                $query->where(function ($sub) use ($search) {
                    $sub->where('description', 'like', "%{$search}%")
                        ->orWhere('action', 'like', "%{$search}%")
                        ->orWhere('target_type', 'like', "%{$search}%")
                        ->orWhereHas('user', function ($uq) use ($search) {
                            $uq->where('first_name', 'like', "%{$search}%")
                                ->orWhere('last_name', 'like', "%{$search}%");
                        });
                });
            }

            foreach ($query->lazyByIdDesc(500) as $log) {
                $userName = $log->user
                    ? trim($log->user->first_name.' '.$log->user->last_name)
                    : 'Guest / System';

                fputcsv($handle, self::sanitizeCsvRow([
                    $log->created_at?->format('Y-m-d H:i:s') ?? '',
                    $userName !== '' ? $userName : 'Admin',
                    $log->action,
                    $log->target_type ?? '—',
                    $log->target_id ?? '—',
                    $log->ip_address ?? '',
                    $log->description ?? '',
                ]));
            }

            fputcsv($handle, []);
            fputcsv($handle, ['Report Generated:', now()->format('Y-m-d H:i:s')]);

            fclose($handle);
        }, 'activity-logs.csv');
    }

    public function exportEventAttendees(Event $event, Request $request): StreamedResponse
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'You do not have permission to export attendees for this event.');
        $requestedType = (string) $request->query('type', 'all');
        $type = in_array($requestedType, ['all', 'rsvp', 'attendance'], true) ? $requestedType : 'all';
        $safeEventSlug = Str::slug($event->name) ?: 'event';
        $safeDate = preg_replace('/[^0-9\-]/', '', (string) ($event->date ?? '')) ?: 'undated';

        return response()->streamDownload(function () use ($event, $type) {
            $handle = fopen('php://output', 'w');

            $headers = [
                'Ticket Code',
                'First Name',
                'Last Name',
                'Contact Number',
                'Email',
                'Attended',
                'Attendance Time',
                'Walk-in',
                'Paid',
                'Amount Paid (PHP)',
                'Payment Type',
            ];

            $query = Attendee::with('user')
                ->where('event_id', $event->id);

            if ($type === 'rsvp') {
                $query->where('is_attended', false);
            } elseif ($type === 'attendance') {
                $query->where('is_attended', true);
            }

            $attendees = $query->lazyById(500);

            $title = match ($type) {
                'rsvp' => 'Registered Passes List',
                'attendance' => 'Checked-In Passes List',
                default => 'All Event Passes'
            };

            fputcsv($handle, self::sanitizeCsvRow([$title.' for '.$event->name.' ('.$event->date.')']));
            fputcsv($handle, []);
            fputcsv($handle, $headers);

            $totalAmountPaid = 0.0;

            foreach ($attendees as $attendee) {
                $amountPaid = (float) ($attendee->amount_paid ?? 0);
                $totalAmountPaid += $amountPaid;

                fputcsv($handle, self::sanitizeCsvRow([
                    $attendee->ticket_code ?? '',
                    $attendee->guest_first_name,
                    $attendee->guest_last_name,
                    $attendee->guest_contact_number,
                    $attendee->email ?? '',
                    $attendee->is_attended ? 'Yes' : 'No',
                    $attendee->attended_time,
                    $attendee->is_walk_in ? 'Yes' : 'No',
                    $attendee->is_paid ? 'Yes' : 'No',
                    number_format($amountPaid, 2, '.', ''),
                    $attendee->payment_type ?? '',
                ]));
            }

            fputcsv($handle, []);
            fputcsv($handle, ['Total Amount Paid (PHP)', number_format($totalAmountPaid, 2, '.', '')]);
            fputcsv($handle, []);
            fputcsv($handle, ['Report Generated:', now()->format('Y-m-d H:i:s')]);

            fclose($handle);
        }, "event-{$type}-{$safeEventSlug}-{$safeDate}.csv");
    }

    /**
     * Neutralize spreadsheet formula injection (CWE-1236) in exported CSV cells.
     *
     * @param  array<int, mixed>  $row
     * @return array<int, string>
     */
    private static function sanitizeCsvRow(array $row): array
    {
        return array_map(static function ($value): string {
            $str = (string) ($value ?? '');

            if ($str !== '' && preg_match('/^[=+\-@\t\r]/', $str) === 1) {
                return "'".$str;
            }

            return $str;
        }, $row);
    }
}

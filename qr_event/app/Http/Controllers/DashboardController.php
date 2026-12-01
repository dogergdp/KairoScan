<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendee;
use App\Models\Event;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user || ! $user->isAdmin()) {
            return redirect()->route('home');
        }

        return $this->renderAdminDashboard($user);
    }

    private function renderAdminDashboard(User $user): Response
    {
        $accessibleEventIds = Event::query()->accessibleBy($user)->pluck('id');
        $totalEvents = $accessibleEventIds->count();
        $finishedEvents = Event::query()->accessibleBy($user)->where('is_finished', true)->count();
        $totalTickets = Attendee::query()->whereIn('event_id', $accessibleEventIds)->count();
        $totalAttendances = Attendee::query()->whereIn('event_id', $accessibleEventIds)->where('is_attended', true)->count();

        $reportEvents = Event::query()
            ->accessibleBy($user)
            ->withCount([
                'attendees as total_registered',
                'attendees as total_attended' => fn ($q) => $q->where('is_attended', true),
            ])
            ->orderBy('date', 'desc')
            ->limit(10)
            ->get([
                'id',
                'name',
                'date',
                'start_time',
                'location',
                'checkin_mode',
                'created_by',
            ])
            ->map(function (Event $event) {
                $pendingPreview = $event->attendees()
                    ->with('user:id,first_name,last_name,contact_number')
                    ->where(function ($q) {
                        $q->where('is_attended', false)
                            ->orWhereNull('is_attended');
                    })
                    ->latest('created_at')
                    ->limit(50)
                    ->get()
                    ->map(fn (Attendee $attendee) => [
                        'id' => $attendee->id,
                        'ticket_code' => $attendee->ticket_code,
                        'name' => $attendee->guest_full_name,
                        'contact_number' => $attendee->guest_contact_number,
                        'attended_time' => null,
                        'is_attended' => false,
                        'is_paid' => (bool) $attendee->is_paid,
                        'created_at' => $attendee->created_at?->toIso8601String(),
                    ]);

                $attendedPreview = $event->attendees()
                    ->with('user:id,first_name,last_name,contact_number')
                    ->where('is_attended', true)
                    ->latest('attended_time')
                    ->limit(50)
                    ->get()
                    ->map(fn (Attendee $attendee) => [
                        'id' => $attendee->id,
                        'ticket_code' => $attendee->ticket_code,
                        'name' => $attendee->guest_full_name,
                        'contact_number' => $attendee->guest_contact_number,
                        'attended_time' => optional($attendee->attended_time)?->format('M d, Y h:i A'),
                        'is_attended' => true,
                        'is_paid' => (bool) $attendee->is_paid,
                    ]);

                return [
                    'id' => $event->id,
                    'name' => $event->name,
                    'date' => $event->date,
                    'start_time' => $event->start_time,
                    'location' => $event->location,
                    'checkin_mode' => $event->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET,
                    'total_registered' => (int) $event->total_registered,
                    'total_attended' => (int) $event->total_attended,
                    'rsvp' => $pendingPreview,
                    'attendees' => $attendedPreview,
                ];
            });

        $events = Event::query()
            ->accessibleBy($user)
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

        return Inertia::render('dashboard/index', [
            'events' => $events,
            'stats' => [
                'total_events' => $totalEvents,
                'finished_events' => $finishedEvents,
                'total_attendees' => $totalTickets,
                'total_attendances' => $totalAttendances,
                'checkin_rate' => $totalTickets > 0 ? round(($totalAttendances / $totalTickets) * 100, 1) : 0,
            ],
            'reportEvents' => $reportEvents,
            'activityLogs' => $this->getRecentLogs($user, $accessibleEventIds->all(), 6),
        ]);
    }

    /**
     * @param  array<int, int>  $accessibleEventIds
     */
    private function getRecentLogs(User $user, array $accessibleEventIds, int $limit)
    {
        return ActivityLog::with('user:id,first_name,last_name')
            ->when(! $user->isSuperAdmin(), function ($query) use ($user, $accessibleEventIds) {
                $query->where(function ($sub) use ($user, $accessibleEventIds) {
                    if ($accessibleEventIds !== []) {
                        $sub->whereIn('event_id', $accessibleEventIds)
                            ->orWhere(function ($own) use ($user) {
                                $own->whereNull('event_id')->where('user_id', $user->id);
                            });
                    } else {
                        $sub->whereNull('event_id')->where('user_id', $user->id);
                    }
                });
            })
            ->orderByDesc('id')
            ->take($limit)
            ->get()
            ->map(function ($log) {
                $userName = $log->user ? trim($log->user->first_name.' '.$log->user->last_name) : 'Guest / System';

                return [
                    'id' => $log->id,
                    'action' => $log->action,
                    'target_type' => $log->target_type,
                    'target_id' => $log->target_id,
                    'description' => $log->description,
                    'user' => $userName !== '' ? $userName : 'Admin',
                    'created_at' => $log->created_at?->format('M d, Y h:i A') ?? '',
                ];
            });
    }
}

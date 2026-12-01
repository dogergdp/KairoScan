<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendee;
use App\Models\Event;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EventPerformanceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $reportEvents = Event::query()
            ->accessibleBy($user)
            ->with([
                'attendees' => fn ($query) => $query
                    ->with('user:id,first_name,last_name,contact_number')
                    ->latest('updated_at'),
            ])
            ->orderBy('date', 'desc')
            ->limit(20)
            ->get()
            ->map(function (Event $event) {
                $totalRegistered = $event->attendees->count();
                $totalAttended = $event->attendees->where('is_attended', true)->count();

                return [
                    'id' => $event->id,
                    'name' => $event->name,
                    'date' => $event->date,
                    'start_time' => $event->start_time,
                    'location' => $event->location,
                    'total_registered' => $totalRegistered,
                    'total_attended' => $totalAttended,
                    'rsvp' => $event->attendees
                        ->where('is_attended', false)
                        ->values()
                        ->map(fn (Attendee $attendee) => [
                            'id' => $attendee->id,
                            'ticket_code' => $attendee->ticket_code,
                            'name' => $attendee->guest_full_name,
                            'contact_number' => $attendee->guest_contact_number,
                            'attended_time' => null,
                            'is_attended' => false,
                        ]),
                    'attendees' => $event->attendees
                        ->where('is_attended', true)
                        ->values()
                        ->map(fn (Attendee $attendee) => [
                            'id' => $attendee->id,
                            'ticket_code' => $attendee->ticket_code,
                            'name' => $attendee->guest_full_name,
                            'contact_number' => $attendee->guest_contact_number,
                            'attended_time' => optional($attendee->attended_time)?->format('M d, Y h:i A'),
                            'is_attended' => true,
                        ]),
                ];
            });

        return Inertia::render('events/performance', [
            'reportEvents' => $reportEvents,
        ]);
    }
}

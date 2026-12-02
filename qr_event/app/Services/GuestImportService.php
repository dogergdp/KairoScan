<?php

namespace App\Services;

use App\Models\Attendee;
use App\Models\Event;

class GuestImportService
{
    /**
     * Import individual guests as temporary per-event tickets (Name, Contact Number, Email + optional Payment).
     *
     * @param  array<int, array<string, mixed>>  $rows
     * @return int Number of tickets created/updated
     */
    public function importFromArray(array $rows, Event $event): int
    {
        $count = 0;

        foreach ($rows as $row) {
            $lookup = [
                'event_id' => $event->id,
                'first_name' => $row['first_name'],
                'last_name' => $row['last_name'],
            ];

            if (! empty($row['contact_number'])) {
                $lookup['contact_number'] = $row['contact_number'];
            } elseif (! empty($row['email'])) {
                $lookup['email'] = $row['email'];
            }

            $attendee = Attendee::query()->firstOrNew($lookup);

            if (empty($attendee->ticket_code)) {
                $attendee->ticket_code = TicketService::generateTicketCode();
            }
            if (empty($attendee->ticket_expires_at)) {
                $attendee->ticket_expires_at = TicketService::defaultExpirationForEvent($event);
            }

            $attendee->user_id = null;
            $attendee->contact_number = $row['contact_number'] ?? $attendee->contact_number;
            $attendee->email = $row['email'] ?? $attendee->email;
            $attendee->is_paid = ! (bool) $event->is_paid || (bool) ($row['is_paid'] ?? $attendee->is_paid ?? false);
            $attendee->amount_paid = $row['amount_paid'] ?? ($attendee->is_paid ? $attendee->amount_paid : null);
            // Do not fabricate guest privacy consent on bulk imports; preserve existing consent if already given.
            $attendee->data_privacy_consent = (bool) ($attendee->data_privacy_consent ?? false);
            $attendee->save();

            $count++;
        }

        return $count;
    }
}

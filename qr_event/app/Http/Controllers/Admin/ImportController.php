<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendee;
use App\Models\Event;
use App\Services\ActivityLogger;
use App\Services\DemoGuard;
use App\Services\GuestImportService;
use App\Services\LiveDashboardService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ImportController extends Controller
{
    /**
     * Export an event's guest list in clean CSV format that can be directly imported into another event.
     */
    public function exportImportableGuests(Request $request, Event $event): StreamedResponse
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'Only payment or super admins who own this event can export guest lists.');

        $safeEventSlug = Str::slug($event->name) ?: "event-{$event->id}";

        return response()->streamDownload(function () use ($event) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'first_name',
                'last_name',
                'contact_number',
                'email',
            ]);

            $query = Attendee::query()
                ->with('user:id,first_name,last_name,contact_number')
                ->where('event_id', $event->id);

            foreach ($query->lazyById(500) as $attendee) {
                $row = [
                    $attendee->guest_first_name,
                    $attendee->guest_last_name,
                    $attendee->guest_contact_number ?? '',
                    $attendee->email ?? '',
                ];

                fputcsv($handle, array_map(static function ($value): string {
                    $str = (string) ($value ?? '');

                    return ($str !== '' && preg_match('/^[=+\-@\t\r]/', $str) === 1) ? "'".$str : $str;
                }, $row));
            }

            fclose($handle);
        }, "guest-list-{$safeEventSlug}.csv", [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Import individual guests from CSV as temporary per-event tickets.
     * CSV format: first_name,last_name[,contact_number][,email][,is_paid][,amount_paid]
     */
    public function importGuests(Request $request, Event $event)
    {
        abort_unless($request->user()?->canManagePayments() && $request->user()?->canAccessEvent($event), 403, 'Only payment or super admins who own this event can import guests.');

        set_time_limit(300);

        $request->validate([
            'file' => 'required|file|mimes:csv,txt',
            'organizer_consent_confirmed' => 'accepted',
        ], [
            'organizer_consent_confirmed.accepted' => 'You must confirm that you have permission to upload these guests’ personal information.',
        ]);

        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');

        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);

            return back()->with('error', 'The CSV file is empty.');
        }

        $firstColLower = strtolower(trim((string) ($header[0] ?? '')));
        $looksLikeHeader = in_array($firstColLower, ['first_name', 'first name', 'firstname'], true);
        if (! $looksLikeHeader && count($header) >= 2) {
            rewind($handle);
        }

        $rowCount = 0;
        $rows = [];
        $errors = [];

        while (($row = fgetcsv($handle)) !== false) {
            $rowCount++;
            if (count($row) < 2) {
                $errors[] = "Row {$rowCount}: Need at least first_name and last_name.";

                continue;
            }

            $firstName = trim((string) ($row[0] ?? ''));
            $lastName = trim((string) ($row[1] ?? ''));
            $rawContact = trim((string) ($row[2] ?? ''));
            $contact = $rawContact !== '' ? $this->normalizeContactNumber($rawContact) : null;
            $email = isset($row[3]) ? strtolower(trim((string) $row[3])) : null;

            if ($email === '') {
                $email = null;
            } elseif (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Row {$rowCount}: Invalid email '{$email}'.";

                continue;
            }

            $isPaid = null;
            if (count($row) >= 5 && trim((string) ($row[4] ?? '')) !== '') {
                $isPaid = $this->normalizeBoolean($row[4]);
                if ($isPaid === null) {
                    $errors[] = "Row {$rowCount}: Invalid paid flag (use yes/no or true/false).";

                    continue;
                }
            }

            $amountPaid = null;
            if (count($row) >= 6 && trim((string) ($row[5] ?? '')) !== '') {
                $amountPaidVal = floatval($row[5]);
                if ($amountPaidVal < 0) {
                    $errors[] = "Row {$rowCount}: Amount paid cannot be negative.";

                    continue;
                }
                $amountPaid = $amountPaidVal;
            }

            if (! $firstName || ! $lastName) {
                $errors[] = "Row {$rowCount}: Missing required first name or last name.";

                continue;
            }

            $rows[] = [
                'first_name' => $firstName,
                'last_name' => $lastName,
                'contact_number' => $contact,
                'email' => $email,
                'is_paid' => $isPaid,
                'amount_paid' => $amountPaid,
            ];
        }

        fclose($handle);

        if (empty($rows)) {
            return back()->with('error', 'No valid guest rows found in the CSV file.');
        }

        if (DemoGuard::enabled()) {
            $maxCsvRows = (int) config('demo.max_csv_rows', 50);
            if (count($rows) > $maxCsvRows) {
                return back()->withErrors([
                    'file' => sprintf('Demo mode allows at most %d rows per CSV upload.', $maxCsvRows),
                ]);
            }

            if (DemoGuard::hasReachedGuestLimit($event, count($rows))) {
                return back()->withErrors([
                    'file' => sprintf('Demo mode allows at most %d total guests per event.', (int) config('demo.max_guests_per_event', 100)),
                ]);
            }
        }

        $service = new GuestImportService;
        $ticketCount = $service->importFromArray($rows, $event);

        ActivityLogger::log(
            action: 'import_guests',
            description: sprintf('Imported %d guest tickets for event %s', $ticketCount, $event->name),
            targetType: 'Event',
            targetId: $event->id,
            userId: $request->user()?->id,
            eventId: $event->id,
        );

        LiveDashboardService::notify('guests_imported', $event->id);

        $message = sprintf('Successfully generated %d temporary guest tickets.', $ticketCount);
        if (count($errors) > 0) {
            $message .= sprintf(' Encountered %d row errors.', count($errors));

            return redirect()->back()->with([
                'success' => $message,
                'import_errors' => $errors,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    private function normalizeBoolean($value): ?bool
    {
        $normalized = strtolower(trim((string) $value));
        if (in_array($normalized, ['yes', 'y', 'true', '1'], true)) {
            return true;
        }
        if (in_array($normalized, ['no', 'n', 'false', '0'], true)) {
            return false;
        }

        return null;
    }

    private function normalizeContactNumber($number): string
    {
        $number = trim((string) $number);
        $number = preg_replace('/[^0-9+]/', '', $number) ?? '';

        if (str_starts_with($number, '639') && strlen($number) === 12) {
            $number = '0'.substr($number, 2);
        }

        return $number;
    }
}

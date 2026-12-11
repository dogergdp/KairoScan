<?php

namespace App\Services;

use App\Models\Attendee;
use App\Models\Event;
use Carbon\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

class TicketService
{
    public const QR_PREFIX = 'EVQR1:';

    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    /**
     * Generate a unique, human-readable temporary ticket code (XXXX-XXXX).
     */
    public static function generateTicketCode(): string
    {
        do {
            $part1 = self::randomSegment(4);
            $part2 = self::randomSegment(4);
            $code = "{$part1}-{$part2}";
        } while (Attendee::query()->where('ticket_code', $code)->exists());

        return $code;
    }

    /**
     * Generate a unique opaque URL token so guest pass URLs never expose the pass code.
     */
    public static function generatePassToken(): string
    {
        do {
            $token = Str::random(32);
        } while (Attendee::query()->where('pass_token', $token)->exists());

        return $token;
    }

    /**
     * Normalize user-typed ticket codes (handles lowercase, spaces, missing dash).
     */
    public static function normalizeTicketCode(?string $input): string
    {
        $cleaned = strtoupper(preg_replace('/[^A-Z0-9]/i', '', trim((string) $input)) ?? '');

        if (strlen($cleaned) === 8) {
            return substr($cleaned, 0, 4).'-'.substr($cleaned, 4, 4);
        }

        return strtoupper(trim((string) $input));
    }

    /**
     * Compute default ticket expiration from an event's date & end_time (end of event + 1 day grace).
     */
    public static function defaultExpirationForEvent(Event $event): Carbon
    {
        $dateStr = $event->date ?: now()->toDateString();
        $timeStr = $event->end_time ?: '23:59';

        try {
            return Carbon::parse("{$dateStr} {$timeStr}")->addDay();
        } catch (\Throwable) {
            return now()->addDays(7);
        }
    }

    /**
     * Encrypt an ultra-compact opaque QR payload (v3: 33 raw bytes => 44 base64url chars)
     * containing NO passcode and NO readable text/URL.
     * Much less dense than legacy double-base64 payloads so phone & laptop cameras scan it instantly.
     * Only this application's Admin / Scanner universal scanner can decipher it.
     */
    public static function encryptQrPayload(Attendee $attendee): string
    {
        $secret = (string) config('app.key');
        $plain = pack('NN', (int) $attendee->id, (int) $attendee->event_id);
        $nonce = substr(
            hash_hmac(
                'sha256',
                "krs3-nonce|{$attendee->id}|{$attendee->event_id}|".($attendee->created_at?->timestamp ?? 0),
                $secret,
                true,
            ),
            0,
            8,
        );
        $keystream = substr(hash_hmac('sha256', 'krs3-enc|'.$nonce, $secret, true), 0, 8);
        $cipher = $plain ^ $keystream;
        $mac = substr(
            hash_hmac('sha256', "\x03".$nonce.$cipher.self::qrSignature($attendee), $secret, true),
            0,
            16,
        );

        return rtrim(strtr(base64_encode("\x03".$nonce.$cipher.$mac), '+/', '-_'), '=');
    }

    /**
     * Check whether raw input looks like an encrypted digital pass QR string.
     */
    public static function looksLikeEncryptedQr(string $rawInput): bool
    {
        $trimmed = trim($rawInput);

        if (str_starts_with($trimmed, self::QR_PREFIX)) {
            return true;
        }

        // v3 compact payload is 44 base64url chars; legacy v2 payload is 64+ chars
        return strlen($trimmed) >= 40 && preg_match('/^[A-Za-z0-9\-_=]+$/', $trimmed) === 1;
    }

    /**
     * Decipher either an opaque encrypted QR pass payload (staff scanner only) OR a typed passcode.
     *
     * @return array{attendee: Attendee, source: 'encrypted_qr'|'ticket_code', expired: bool}|null
     */
    public static function decipher(string $rawInput, bool $allowEncryptedQr = true): ?array
    {
        $trimmed = trim($rawInput);

        if ($trimmed === '') {
            return null;
        }

        // 1. Opaque encrypted QR pass payload (v3 compact binary OR legacy v2 ciphertext — NO passcode inside)
        if ($allowEncryptedQr && self::looksLikeEncryptedQr($trimmed) && ! str_starts_with($trimmed, self::QR_PREFIX)) {
            $decodedBytes = self::base64UrlDecode($trimmed);

            // 1a. v3 compact 33-byte authenticated encrypted payload
            if ($decodedBytes !== null && strlen($decodedBytes) === 33 && ord($decodedBytes[0]) === 3) {
                $secret = (string) config('app.key');
                $nonce = substr($decodedBytes, 1, 8);
                $cipher = substr($decodedBytes, 9, 8);
                $mac = substr($decodedBytes, 17, 16);

                $keystream = substr(hash_hmac('sha256', 'krs3-enc|'.$nonce, $secret, true), 0, 8);
                $plain = $cipher ^ $keystream;
                $unpacked = unpack('Nid/Neid', $plain);

                if (is_array($unpacked) && ! empty($unpacked['id']) && ! empty($unpacked['eid'])) {
                    $attendee = Attendee::query()
                        ->with('event')
                        ->where('id', (int) $unpacked['id'])
                        ->where('event_id', (int) $unpacked['eid'])
                        ->first();

                    if ($attendee) {
                        $expectedMac = substr(
                            hash_hmac('sha256', "\x03".$nonce.$cipher.self::qrSignature($attendee), $secret, true),
                            0,
                            16,
                        );

                        if (hash_equals($expectedMac, $mac)) {
                            return [
                                'attendee' => $attendee,
                                'source' => 'encrypted_qr',
                                'expired' => $attendee->isTicketExpired() || (bool) $attendee->event?->is_finished,
                            ];
                        }
                    }
                }
            }

            // 1b. Legacy v2 base64url Crypt::encryptString JSON payload
            if ($decodedBytes !== null) {
                try {
                    $json = Crypt::decryptString($decodedBytes);
                    $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
                } catch (\Throwable) {
                    $data = null;
                }

                if (
                    is_array($data)
                    && ($data['v'] ?? null) === 2
                    && ! empty($data['id'])
                    && ! empty($data['eid'])
                    && ! empty($data['sig'])
                ) {
                    $attendee = Attendee::query()
                        ->with('event')
                        ->where('id', (int) $data['id'])
                        ->where('event_id', (int) $data['eid'])
                        ->first();

                    if ($attendee && hash_equals(self::qrSignature($attendee), (string) $data['sig'])) {
                        return [
                            'attendee' => $attendee,
                            'source' => 'encrypted_qr',
                            'expired' => $attendee->isTicketExpired() || (bool) $attendee->event?->is_finished,
                        ];
                    }
                }
            }
        }

        // 2. Legacy EVQR1:... encrypted payload (backward compatibility for existing staff scans)
        if ($allowEncryptedQr && str_starts_with($trimmed, self::QR_PREFIX)) {
            $cipher = substr($trimmed, strlen(self::QR_PREFIX));

            try {
                $json = Crypt::decryptString($cipher);
                $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
            } catch (\Throwable) {
                return null;
            }

            if (! is_array($data) || empty($data['id']) || empty($data['code']) || empty($data['event_id'])) {
                return null;
            }

            $attendee = Attendee::query()
                ->with('event')
                ->where('id', (int) $data['id'])
                ->where('event_id', (int) $data['event_id'])
                ->where('ticket_code', (string) $data['code'])
                ->first();

            if (! $attendee) {
                return null;
            }

            return [
                'attendee' => $attendee,
                'source' => 'encrypted_qr',
                'expired' => $attendee->isTicketExpired() || (bool) $attendee->event?->is_finished,
            ];
        }

        // Reject encrypted QR strings when public lookup only allows passcodes
        if (! $allowEncryptedQr && self::looksLikeEncryptedQr($trimmed)) {
            return null;
        }

        // 3. Ticket URL (e.g. https://.../ticket/ABCD-1234 or /ticket/ABCD-1234)
        $codeCandidate = $trimmed;
        if (preg_match('#/ticket/([A-Za-z0-9\-]+)#', $trimmed, $matches)) {
            $codeCandidate = $matches[1];
        }

        $normalized = self::normalizeTicketCode($codeCandidate);
        if ($normalized === '') {
            return null;
        }

        $attendee = Attendee::query()
            ->with('event')
            ->where('ticket_code', $normalized)
            ->first();

        if (! $attendee) {
            return null;
        }

        return [
            'attendee' => $attendee,
            'source' => 'ticket_code',
            'expired' => $attendee->isTicketExpired() || (bool) $attendee->event?->is_finished,
        ];
    }

    private static function qrSignature(Attendee $attendee): string
    {
        return hash_hmac(
            'sha256',
            "{$attendee->id}|{$attendee->event_id}|".($attendee->created_at?->timestamp ?? 0),
            (string) config('app.key'),
        );
    }

    private static function base64UrlDecode(string $input): ?string
    {
        $remainder = strlen($input) % 4;
        if ($remainder > 0) {
            $input .= str_repeat('=', 4 - $remainder);
        }

        $decoded = base64_decode(strtr($input, '-_', '+/'), true);

        return $decoded === false ? null : $decoded;
    }

    /**
     * Single source of truth for age-based ticket fee (PHP).
     * Age 12+ => 200, Age 5-11 => 100, Under 5 or unspecified => 0.
     */
    public static function calculateCostByAge(?int $age): int
    {
        if ($age === null) {
            return 0;
        }

        if ($age >= 12) {
            return 200;
        }

        if ($age >= 5) {
            return 100;
        }

        return 0;
    }

    public static function calculateDueAmount(Attendee $attendee): int
    {
        return self::calculateCostByAge($attendee->resolved_age);
    }

    public static function costBracket(?int $age): string
    {
        return (string) self::calculateCostByAge($age);
    }

    /**
     * Build a consistent serialized ticket payload for Inertia / JSON responses.
     */
    public static function serializeTicket(Attendee $attendee, bool $includeQrPayload = true, bool $maskPii = false): array
    {
        $attendee->loadMissing('event');
        $event = $attendee->event;
        $checkinMode = $event?->checkin_mode ?? Event::CHECKIN_MODE_QR_TICKET;
        $shouldEmitQr = $includeQrPayload
            && $checkinMode === Event::CHECKIN_MODE_QR_TICKET
            && ! ($event?->is_finished ?? false);

        return [
            'id' => $attendee->id,
            'event_id' => $attendee->event_id,
            'ticket_code' => $attendee->ticket_code,
            'pass_token' => $attendee->pass_token,
            'qr_payload' => $shouldEmitQr ? self::encryptQrPayload($attendee) : null,
            'ticket_expires_at' => $attendee->ticket_expires_at?->toIso8601String(),
            'is_expired' => $attendee->isTicketExpired() || (bool) ($event?->is_finished ?? false),
            'first_name' => $attendee->guest_first_name,
            'last_name' => $attendee->guest_last_name,
            'full_name' => $attendee->guest_full_name,
            'contact_number' => $maskPii
                ? self::maskContactNumber($attendee->guest_contact_number)
                : $attendee->guest_contact_number,
            'email' => $maskPii
                ? self::maskEmail($attendee->email)
                : $attendee->email,
            'is_attended' => (bool) $attendee->is_attended,
            'attended_time' => $attendee->attended_time?->toIso8601String(),
            'attended_time_formatted' => $attendee->attended_time?->format('M d, Y h:i A'),
            'is_walk_in' => (bool) $attendee->is_walk_in,
            'is_paid' => (bool) $attendee->is_paid,
            'amount_paid' => $attendee->amount_paid,
            'payment_type' => $attendee->payment_type,
            'payment_remarks' => $attendee->payment_remarks,
            'event' => $event ? [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->date,
                'start_time' => $event->start_time,
                'end_time' => $event->end_time,
                'location' => $event->location,
                'description' => $event->description,
                'banner_image' => $event->banner_image,
                'banner_url' => $event->banner_url,
                'is_ongoing' => (bool) $event->is_ongoing,
                'is_finished' => (bool) $event->is_finished,
                'checkin_mode' => $event->checkin_mode ?? 'qr_ticket',
                'is_paid' => (bool) $event->is_paid,
            ] : null,
        ];
    }

    public static function maskContactNumber(?string $contact): ?string
    {
        $trimmed = trim((string) $contact);
        if ($trimmed === '') {
            return null;
        }

        $len = strlen($trimmed);
        if ($len <= 4) {
            return str_repeat('•', $len);
        }

        if ($len <= 7) {
            return substr($trimmed, 0, 2).' ••• '.substr($trimmed, -2);
        }

        return substr($trimmed, 0, 4).' ••• '.substr($trimmed, -4);
    }

    public static function maskEmail(?string $email): ?string
    {
        $trimmed = trim((string) $email);
        if ($trimmed === '' || ! str_contains($trimmed, '@')) {
            return null;
        }

        [$local, $domain] = explode('@', $trimmed, 2);
        $visible = strlen($local) <= 2 ? substr($local, 0, 1) : substr($local, 0, 2);

        return $visible.'***@'.$domain;
    }

    private static function randomSegment(int $length): string
    {
        $max = strlen(self::ALPHABET) - 1;
        $out = '';

        for ($i = 0; $i < $length; $i++) {
            $out .= self::ALPHABET[random_int(0, $max)];
        }

        return $out;
    }
}

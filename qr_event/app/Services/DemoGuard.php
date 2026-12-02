<?php

namespace App\Services;

use App\Models\Event;
use App\Models\User;

class DemoGuard
{
    public static function enabled(): bool
    {
        return (bool) config('demo.enabled', false);
    }

    public static function isProtectedUser(?User $user): bool
    {
        if (! self::enabled() || ! $user) {
            return false;
        }

        $protected = array_map(
            static fn ($email) => strtolower(trim((string) $email)),
            (array) config('demo.protected_emails', []),
        );

        return in_array(strtolower(trim((string) $user->email)), $protected, true);
    }

    public static function abortIfProtectedUser(?User $user, string $message = 'This action is disabled for demo accounts.'): void
    {
        if (self::isProtectedUser($user)) {
            abort(403, $message);
        }
    }

    public static function hasReachedEventLimit(): bool
    {
        if (! self::enabled()) {
            return false;
        }

        return Event::query()->count() >= (int) config('demo.max_events', 10);
    }

    public static function hasReachedGuestLimit(Event $event, int $addingCount = 1): bool
    {
        if (! self::enabled()) {
            return false;
        }

        return ($event->attendees()->count() + $addingCount) > (int) config('demo.max_guests_per_event', 100);
    }

    public static function allowsBannerUploads(): bool
    {
        if (! self::enabled()) {
            return true;
        }

        return (bool) config('demo.allow_banner_uploads', false);
    }
}

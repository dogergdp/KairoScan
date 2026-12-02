<?php

namespace App\Http\Middleware;

use App\Services\DemoGuard;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'isAdmin' => $user?->isAdmin() ?? false,
            'isScannerOnly' => $user?->isScannerOnly() ?? false,
            'userCapabilities' => $user ? [
                'canManageAttendees' => $user->canManageAttendees(),
                'canManagePayments' => $user->canManagePayments(),
                'canMarkAttendance' => $user->canMarkAttendance(),
                'canOverrideUnpaidCheckIn' => $user->canOverrideUnpaidCheckIn(),
                'canEditTicket' => $user->canOverrideUnpaidCheckIn(),
                'canCreateEvents' => $user->canCreateEvents(),
                'canManageStaffAccounts' => $user->canManageStaffAccounts(),
                'isSuperAdmin' => $user->isSuperAdmin(),
                'isScannerOnly' => $user->isScannerOnly(),
            ] : null,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'issued_passcode' => fn () => $request->session()->get('issued_passcode'),
            ],
            'demoMode' => [
                'enabled' => DemoGuard::enabled(),
                'resetHours' => (int) config('demo.reset_interval_hours', 2),
                'allowBannerUploads' => DemoGuard::allowsBannerUploads(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}

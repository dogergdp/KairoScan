<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Event;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LogController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->canManagePayments(), 403, 'Only admins can view activity logs.');

        $accessibleEventIds = $user->isSuperAdmin()
            ? []
            : Event::query()->accessibleBy($user)->pluck('id')->all();

        $search = trim((string) $request->query('search', ''));
        $action = trim((string) $request->query('action', 'all'));
        $days = (string) $request->query('days', 'all');
        $daysInt = in_array($days, ['7', '30', '90'], true) ? (int) $days : 0;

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
            })
            ->orderByDesc('id');

        if ($action !== '' && $action !== 'all') {
            $query->where('action', $action);
        }

        if ($daysInt > 0) {
            $query->where('created_at', '>=', now()->subDays($daysInt));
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

        $logs = $query
            ->paginate(25)
            ->withQueryString()
            ->through(function (ActivityLog $log) {
                $userName = $log->user
                    ? trim($log->user->first_name.' '.$log->user->last_name)
                    : 'Guest / System';

                return [
                    'id' => $log->id,
                    'action' => $log->action,
                    'target_type' => $log->target_type,
                    'target_id' => $log->target_id,
                    'description' => $log->description,
                    'ip_address' => $log->ip_address,
                    'user' => $userName !== '' ? $userName : 'Admin',
                    'created_at' => $log->created_at?->format('M d, Y h:i A') ?? '',
                ];
            });

        $availableActions = ActivityLog::query()
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action')
            ->values();

        return Inertia::render('admin/logs', [
            'logs' => $logs,
            'availableActions' => $availableActions,
            'retentionDays' => (int) config('logging.activity_retention_days', 90),
            'filters' => [
                'search' => $search,
                'action' => $action !== '' ? $action : 'all',
                'days' => $daysInt > 0 ? (string) $daysInt : 'all',
            ],
        ]);
    }
}

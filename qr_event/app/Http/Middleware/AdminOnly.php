<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AdminOnly
{
    /**
     * Route names accessible to scanner-only accounts.
     *
     * @var list<string>
     */
    private const SCANNER_ALLOWED_ROUTES = [
        'admin.scanner',
        'admin.tickets.decipher',
        'admin.tickets.checkin',
    ];

    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isAdmin()) {
            abort(403);
        }

        if ($user->isScannerOnly()) {
            $routeName = $request->route()?->getName();

            if (! in_array($routeName, self::SCANNER_ALLOWED_ROUTES, true)) {
                if ($request->expectsJson() || ! $request->isMethod('GET')) {
                    abort(403, 'Scanner accounts can only access the QR Scanner.');
                }

                return redirect()->route('admin.scanner');
            }
        }

        return $next($request);
    }
}

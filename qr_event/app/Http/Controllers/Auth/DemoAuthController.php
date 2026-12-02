<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\DemoGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class DemoAuthController extends Controller
{
    /**
     * One-click Demo Login (active ONLY when APP_DEMO_MODE=true).
     */
    public function login(Request $request): RedirectResponse
    {
        abort_unless(DemoGuard::enabled(), 404);

        $validated = $request->validate([
            'persona' => ['required', 'string', Rule::in(['admin', 'scanner'])],
        ]);

        $email = $validated['persona'] === 'scanner'
            ? 'scanner@eventqr.demo'
            : 'payment@eventqr.demo';

        $user = User::query()->where('email', $email)->first();

        if (! $user) {
            return back()->withErrors([
                'email' => 'Demo account is not seeded yet. Run php artisan demo:reset.',
            ]);
        }

        Auth::login($user, remember: false);
        $request->session()->regenerate();

        if ($user->isScannerOnly()) {
            return redirect()->route('admin.scanner');
        }

        return redirect()->route('dashboard');
    }
}

<?php

namespace App\Providers;

use App\Services\ActivityLogger;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureRateLimiting();
        $this->configureUrlGeneration();
        $this->configureActivityLogging();
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => Password::min(8));
    }

    /**
     * Configure application-wide named rate limiters.
     */
    protected function configureRateLimiting(): void
    {
        $sessionKey = static fn (Request $request): string => ($request->hasSession() ? $request->session()->getId() : 'nosess').'|'.$request->ip();

        // Public passcode / QR lookup & code verification (strict per-session, venue-WiFi-safe per-IP)
        RateLimiter::for('ticket-lookup', function (Request $request) use ($sessionKey) {
            if ($request->user()?->isAdmin()) {
                return Limit::perMinute(180)->by('admin:'.$request->user()->id);
            }

            return [
                Limit::perMinute(25)->by('sess:'.$sessionKey($request)),
                Limit::perMinute(180)->by('ip:'.$request->ip()),
            ];
        });

        // Public guest self-registration (blocks spam while allowing concurrent venue Wi-Fi check-ins)
        RateLimiter::for('ticket-register', function (Request $request) use ($sessionKey) {
            return [
                Limit::perMinute(10)->by('sess:'.$sessionKey($request)),
                Limit::perMinute(120)->by('ip:'.$request->ip()),
            ];
        });

        // Guest self-check-in submission
        RateLimiter::for('ticket-checkin', function (Request $request) use ($sessionKey) {
            return [
                Limit::perMinute(15)->by('sess:'.$sessionKey($request)),
                Limit::perMinute(180)->by('ip:'.$request->ip()),
            ];
        });

        // Public Event QR landing pages
        RateLimiter::for('qr-public', function (Request $request) use ($sessionKey) {
            return [
                Limit::perMinute(60)->by('sess:'.$sessionKey($request)),
                Limit::perMinute(300)->by('ip:'.$request->ip()),
            ];
        });

        // Admin scanner decipher & check-in (fast enough for busy entrances)
        RateLimiter::for('admin-scanner', function (Request $request) {
            return Limit::perMinute(120)->by((string) ($request->user()?->id ?: $request->ip()));
        });

        // Admin CSV exports & bulk guest imports (protects server resources)
        RateLimiter::for('admin-exports', function (Request $request) {
            return Limit::perMinute(15)->by((string) ($request->user()?->id ?: $request->ip()));
        });

        // Admin write mutations
        RateLimiter::for('admin-writes', function (Request $request) {
            return Limit::perMinute(60)->by((string) ($request->user()?->id ?: $request->ip()));
        });

        // Passkey authentication ceremony (options + assertion verification)
        RateLimiter::for('passkey-auth', function (Request $request) {
            return Limit::perMinute(20)->by('ip:'.$request->ip());
        });

        // Authenticated API endpoints
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by((string) ($request->user()?->id ?: $request->ip()));
        });
    }

    /**
     * Force HTTPS for URLs in production or when APP_URL uses HTTPS (e.g., ngrok, Cloudflare, Cloud Run).
     */
    protected function configureUrlGeneration(): void
    {
        $appUrl = (string) config('app.url');
        if ($this->app->isProduction() || str_starts_with($appUrl, 'https://')) {
            URL::forceScheme('https');
        }
    }

    /**
     * Configure global activity logging listeners.
     */
    protected function configureActivityLogging(): void
    {
        Event::listen(Login::class, function (Login $event): void {
            if (ActivityLogger::consumeSuppressLoginEvent()) {
                return;
            }

            $user = $event->user;
            $userId = data_get($user, 'id');
            $firstName = (string) data_get($user, 'first_name', '');
            $lastName = (string) data_get($user, 'last_name', '');
            $fullName = trim($firstName.' '.$lastName);

            ActivityLogger::log(
                action: 'user_login',
                description: sprintf('User logged in: %s', $fullName !== '' ? $fullName : 'Unknown user'),
                targetType: 'User',
                targetId: is_numeric($userId) ? (int) $userId : null,
                userId: is_numeric($userId) ? (int) $userId : null,
                captureIp: true,
            );
        });
    }
}

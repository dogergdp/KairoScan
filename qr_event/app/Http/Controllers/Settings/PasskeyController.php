<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\DemoGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\LaravelPasskeys\Actions\GeneratePasskeyRegisterOptionsAction;
use Spatie\LaravelPasskeys\Actions\StorePasskeyAction;
use Spatie\LaravelPasskeys\Exceptions\InvalidPasskey;
use Spatie\LaravelPasskeys\Models\Passkey;
use Spatie\LaravelPasskeys\Support\Config;
use Throwable;

class PasskeyController extends Controller
{
    /**
     * Show the user's passkeys settings page.
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $passkeys = $user->passkeys()
            ->latest()
            ->get()
            ->map(fn (Passkey $passkey) => [
                'id' => $passkey->id,
                'name' => $passkey->name,
                'created_at' => $passkey->created_at?->format('M d, Y h:i A'),
                'last_used_at' => $passkey->last_used_at?->diffForHumans(),
            ]);

        return Inertia::render('settings/passkeys', [
            'passkeys' => $passkeys,
        ]);
    }

    /**
     * Generate WebAuthn registration options JSON for the authenticated user.
     */
    public function registerOptions(Request $request): HttpResponse
    {
        /** @var User $user */
        $user = $request->user();
        DemoGuard::abortIfProtectedUser($user, 'Passkey registration is disabled for shared demo accounts.');

        $action = Config::getAction(
            'generate_passkey_register_options',
            GeneratePasskeyRegisterOptionsAction::class,
        );

        $optionsJson = (string) $action->execute($user, asJson: true);

        Session::put('passkey-registration-options', $optionsJson);

        return response($optionsJson, 200, [
            'Content-Type' => 'application/json',
        ]);
    }

    /**
     * Validate and store a newly registered passkey for the authenticated user.
     */
    public function store(Request $request): JsonResponse
    {
        DemoGuard::abortIfProtectedUser($request->user(), 'Passkey registration is disabled for shared demo accounts.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'passkey' => ['required', 'json'],
        ]);

        $optionsJson = Session::pull('passkey-registration-options');

        if (blank($optionsJson)) {
            return response()->json([
                'ok' => false,
                'message' => 'Your passkey registration session expired. Please try again.',
            ], 422);
        }

        /** @var User $user */
        $user = $request->user();

        $storePasskeyAction = Config::getAction(
            'store_passkey',
            StorePasskeyAction::class,
        );

        try {
            $passkey = $storePasskeyAction->execute(
                $user,
                (string) $validated['passkey'],
                (string) $optionsJson,
                $request->getHost(),
                ['name' => trim($validated['name'])],
            );
        } catch (InvalidPasskey|Throwable $exception) {
            Log::warning('Passkey registration verification failed.', [
                'user_id' => $user->id,
                'host' => $request->getHost(),
                'rp_id' => Config::getRelyingPartyId(),
                'error' => $exception->getMessage(),
                'previous' => $exception->getPrevious()?->getMessage(),
            ]);

            return response()->json([
                'ok' => false,
                'message' => app()->isLocal()
                    ? 'Could not verify passkey: '.($exception->getPrevious()?->getMessage() ?: $exception->getMessage())
                    : 'Could not verify the passkey from your device. Please try again.',
            ], 422);
        }

        ActivityLogger::log(
            action: 'passkey_registered',
            description: sprintf('Registered passkey "%s"', $passkey->name),
            targetType: 'Passkey',
            targetId: $passkey->id,
            userId: $user->id,
            captureIp: true,
        );

        return response()->json([
            'ok' => true,
            'passkey' => [
                'id' => $passkey->id,
                'name' => $passkey->name,
                'created_at' => $passkey->created_at?->format('M d, Y h:i A'),
                'last_used_at' => null,
            ],
        ], 201);
    }

    /**
     * Delete one of the authenticated user's passkeys.
     */
    public function destroy(Request $request, Passkey $passkey): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(
            (int) $passkey->authenticatable_id === (int) $user->id,
            403,
            'You do not have permission to delete this passkey.',
        );

        $passkeyName = $passkey->name;
        $passkeyId = $passkey->id;
        $passkey->delete();

        ActivityLogger::log(
            action: 'passkey_deleted',
            description: sprintf('Deleted passkey "%s"', $passkeyName),
            targetType: 'Passkey',
            targetId: $passkeyId,
            userId: $user->id,
            captureIp: true,
        );

        return back()->with('success', 'Passkey removed.');
    }
}

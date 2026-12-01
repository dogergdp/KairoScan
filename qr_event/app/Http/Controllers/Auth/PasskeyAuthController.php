<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Session;
use Spatie\LaravelPasskeys\Actions\FindPasskeyToAuthenticateAction;
use Spatie\LaravelPasskeys\Actions\GeneratePasskeyAuthenticationOptionsAction;
use Spatie\LaravelPasskeys\Events\PasskeyUsedToAuthenticateEvent;
use Spatie\LaravelPasskeys\Http\Requests\AuthenticateUsingPasskeysRequest;
use Spatie\LaravelPasskeys\Support\Config;

class PasskeyAuthController extends Controller
{
    /**
     * Generate WebAuthn authentication options JSON and store the challenge in session.
     */
    public function authenticationOptions(): Response
    {
        $action = Config::getAction(
            'generate_passkey_authentication_options',
            GeneratePasskeyAuthenticationOptionsAction::class,
        );

        $optionsJson = $action->execute();

        return response($optionsJson, 200, [
            'Content-Type' => 'application/json',
        ]);
    }

    /**
     * Verify a WebAuthn passkey assertion and sign in the associated admin account.
     */
    public function authenticate(AuthenticateUsingPasskeysRequest $request): JsonResponse
    {
        $passkeyOptions = Session::pull('passkey-authentication-options');

        if (blank($passkeyOptions)) {
            return response()->json([
                'ok' => false,
                'message' => 'Your passkey sign-in session expired. Please try again.',
            ], 422);
        }

        $findPasskeyAction = Config::getAction(
            'find_passkey',
            FindPasskeyToAuthenticateAction::class,
        );

        $passkey = $findPasskeyAction->execute(
            (string) $request->input('start_authentication_response'),
            (string) $passkeyOptions,
        );

        if (! $passkey) {
            return response()->json([
                'ok' => false,
                'message' => 'Passkey could not be verified. Please make sure this passkey is registered to an admin account.',
            ], 422);
        }

        $authenticatable = $passkey->authenticatable;

        if (! $authenticatable instanceof User || ! $authenticatable->isAdmin()) {
            return response()->json([
                'ok' => false,
                'message' => 'This passkey is not linked to an authorized admin account.',
            ], 403);
        }

        ActivityLogger::suppressNextLoginEvent();
        Auth::login($authenticatable, $request->boolean('remember', true));
        Session::regenerate();

        event(new PasskeyUsedToAuthenticateEvent($passkey, $request));

        ActivityLogger::log(
            action: 'passkey_login',
            description: sprintf('Signed in with passkey "%s"', $passkey->name),
            targetType: 'User',
            targetId: $authenticatable->id,
            userId: $authenticatable->id,
            captureIp: true,
        );

        if ($authenticatable->isScannerOnly()) {
            return response()->json([
                'ok' => true,
                'redirect' => route('admin.scanner'),
            ]);
        }

        $redirectUrl = Session::pull('login_redirect_url');
        $safeRedirect = is_string($redirectUrl)
            && str_starts_with($redirectUrl, '/')
            && ! str_starts_with($redirectUrl, '//')
            ? $redirectUrl
            : route('dashboard');

        return response()->json([
            'ok' => true,
            'redirect' => $safeRedirect,
        ]);
    }
}

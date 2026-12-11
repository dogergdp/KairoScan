import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    browserSupportsWebAuthn,
    startAuthentication,
    WebAuthnError,
} from '@simplewebauthn/browser';
import { Fingerprint, ScanLine, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthCardLayout from '@/layouts/auth/auth-card-layout';

const getXsrfHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };

    const cookieMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (cookieMatch?.[1]) {
        headers['X-XSRF-TOKEN'] = decodeURIComponent(cookieMatch[1]);
    } else {
        const metaToken =
            document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
        if (metaToken) {
            headers['X-CSRF-TOKEN'] = metaToken;
        }
    }

    return headers;
};

export default function AdminLogin() {
    const { demoMode } = usePage().props as {
        demoMode?: { enabled?: boolean; resetHours?: number };
    };
    const [passkeyBusy, setPasskeyBusy] = useState(false);
    const [demoBusy, setDemoBusy] = useState<'admin' | 'scanner' | null>(null);
    const [passkeyError, setPasskeyError] = useState<string | null>(null);
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        admin_login: '1',
    });

    const handleDemoLogin = (persona: 'admin' | 'scanner') => {
        setDemoBusy(persona);
        router.post(
            '/admin/demo-login',
            { persona },
            {
                onFinish: () => setDemoBusy(null),
            },
        );
    };

    const webAuthnSupported =
        typeof window !== 'undefined' && browserSupportsWebAuthn();

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setPasskeyError(null);
        post('/login');
    };

    const handlePasskeyLogin = async () => {
        setPasskeyBusy(true);
        setPasskeyError(null);

        try {
            const optionsRes = await fetch('/passkeys/authentication-options', {
                method: 'POST',
                headers: getXsrfHeaders(),
                credentials: 'same-origin',
            });

            if (!optionsRes.ok) {
                throw new Error('Too many attempts or session expired. Please try again.');
            }

            const optionsJSON = await optionsRes.json();
            const assertionResponse = await startAuthentication({ optionsJSON });

            const authRes = await fetch('/passkeys/authenticate', {
                method: 'POST',
                headers: {
                    ...getXsrfHeaders(),
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    start_authentication_response: JSON.stringify(assertionResponse),
                    remember: true,
                }),
            });

            const authJson = await authRes.json();

            if (!authRes.ok || !authJson.ok) {
                setPasskeyError(authJson.message || 'Passkey sign-in failed.');
                return;
            }

            router.visit(authJson.redirect || '/dashboard');
        } catch (err) {
            if (err instanceof WebAuthnError && err.code === 'ERROR_CEREMONY_ABORTED') {
                setPasskeyError('Passkey sign-in was cancelled.');
            } else if (err instanceof Error && err.name === 'NotAllowedError') {
                setPasskeyError('Passkey prompt was cancelled or timed out.');
            } else {
                setPasskeyError(
                    err instanceof Error
                        ? err.message
                        : 'Unable to sign in with passkey. Please use your email and password.',
                );
            }
        } finally {
            setPasskeyBusy(false);
        }
    };

    return (
        <AuthCardLayout
            title="Admin Login"
            description="Enter your email and password to access admin panel"
        >
            <Head title="Admin Login" />

            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            type="email"
                            name="email"
                            required
                            autoFocus
                            autoComplete="email"
                            placeholder="Enter email address"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            disabled={processing || passkeyBusy}
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="password">Password</Label>
                        <Input
                            id="password"
                            type="password"
                            name="password"
                            required
                            autoComplete="current-password"
                            placeholder="Enter password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            disabled={processing || passkeyBusy}
                        />
                        <InputError message={errors.password} />
                    </div>

                    <Button
                        type="submit"
                        className="mt-2 w-full"
                        disabled={processing || passkeyBusy || !data.email || !data.password}
                        data-test="admin-login-button"
                    >
                        {processing ? (
                            <>
                                <Spinner />
                                <span className="ml-2">Logging in...</span>
                            </>
                        ) : (
                            'Log in as admin'
                        )}
                    </Button>

                    {webAuthnSupported && (
                        <>
                            <div className="flex items-center gap-3">
                                <div className="h-px flex-1 bg-border" />
                                <span className="text-xs text-muted-foreground">or</span>
                                <div className="h-px flex-1 bg-border" />
                            </div>

                            <Button
                                type="button"
                                variant="outline"
                                onClick={handlePasskeyLogin}
                                disabled={processing || passkeyBusy}
                                className="w-full gap-2"
                                data-test="passkey-login-button"
                            >
                                {passkeyBusy ? (
                                    <>
                                        <Spinner />
                                        <span>Verifying passkey...</span>
                                    </>
                                ) : (
                                    <>
                                        <Fingerprint className="h-4 w-4" />
                                        <span>Sign in with Passkey</span>
                                    </>
                                )}
                            </Button>

                            {passkeyError && (
                                <p className="text-center text-xs font-medium text-destructive">
                                    {passkeyError}
                                </p>
                            )}
                        </>
                    )}

                    {demoMode?.enabled && (
                        <div className="space-y-2.5 rounded-2xl bg-muted/50 p-4 dark:bg-muted/30">
                            <p className="text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Instant Live Demo
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={processing || passkeyBusy || demoBusy !== null}
                                    onClick={() => handleDemoLogin('admin')}
                                    className="w-full gap-1.5 text-xs"
                                >
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    {demoBusy === 'admin' ? 'Signing in...' : 'Demo Admin'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={processing || passkeyBusy || demoBusy !== null}
                                    onClick={() => handleDemoLogin('scanner')}
                                    className="w-full gap-1.5 text-xs"
                                >
                                    <ScanLine className="h-3.5 w-3.5" />
                                    {demoBusy === 'scanner' ? 'Signing in...' : 'Demo Scanner'}
                                </Button>
                            </div>
                            <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                                Shared public sandbox &mdash; do not enter real personal or payment info. Sample data resets automatically every {demoMode.resetHours ?? 2}{' '}
                                {(demoMode.resetHours ?? 2) === 1 ? 'hour' : 'hours'}.
                            </p>
                        </div>
                    )}

                    {processing && (
                        <div className="text-center text-sm text-muted-foreground mt-2">
                            Authenticating your credentials...
                        </div>
                    )}
                </div>

                <div className="space-y-2 text-center text-sm text-muted-foreground">
                    <div>
                        Looking for your event pass?{' '}
                        <TextLink href="/scan">
                            Scan QR or Open Pass
                        </TextLink>
                    </div>
                    <div className="flex items-center justify-center gap-3 text-xs">
                        <Link href="/privacy" className="hover:text-foreground hover:underline">
                            Privacy Policy
                        </Link>
                        <span>&bull;</span>
                        <Link href="/terms" className="hover:text-foreground hover:underline">
                            Terms of Service
                        </Link>
                    </div>
                </div>
            </form>
        </AuthCardLayout>
    );
}

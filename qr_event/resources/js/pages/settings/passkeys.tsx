import { Head, router } from '@inertiajs/react';
import {
    browserSupportsWebAuthn,
    startRegistration,
    WebAuthnError,
} from '@simplewebauthn/browser';
import {
    AlertTriangle,
    Fingerprint,
    KeyRound,
    Plus,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import type { BreadcrumbItem } from '@/types';

interface PasskeyItem {
    id: number;
    name: string;
    created_at: string | null;
    last_used_at: string | null;
}

interface PasskeysPageProps {
    passkeys: PasskeyItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Passkeys',
        href: '/settings/passkeys',
    },
];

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

export default function PasskeysSettings({ passkeys = [] }: PasskeysPageProps) {
    const [passkeyName, setPasskeyName] = useState('');
    const [registering, setRegistering] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const webAuthnSupported =
        typeof window !== 'undefined' && browserSupportsWebAuthn();

    const handleRegisterPasskey = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const trimmedName = passkeyName.trim();
        if (!trimmedName) {
            setErrorMsg('Please give your passkey a recognizable name (e.g., Windows Hello or MacBook Touch ID).');
            return;
        }

        setRegistering(true);
        setErrorMsg(null);

        try {
            const optionsRes = await fetch('/settings/passkeys/options', {
                method: 'POST',
                headers: getXsrfHeaders(),
                credentials: 'same-origin',
            });

            if (!optionsRes.ok) {
                let serverMessage = 'Could not start passkey registration. Please try again.';
                try {
                    const errJson = await optionsRes.json();
                    if (errJson?.message) {
                        serverMessage = errJson.message;
                    }
                } catch {
                    // non-JSON response
                }
                if (optionsRes.status === 419) {
                    serverMessage = 'Your session token expired. Please refresh the page and try again.';
                }
                throw new Error(serverMessage);
            }

            const optionsJSON = await optionsRes.json();
            const registrationResponse = await startRegistration({ optionsJSON });

            const storeRes = await fetch('/settings/passkeys', {
                method: 'POST',
                headers: {
                    ...getXsrfHeaders(),
                    'Content-Type': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    name: trimmedName,
                    passkey: JSON.stringify(registrationResponse),
                }),
            });

            const storeJson = await storeRes.json();

            if (!storeRes.ok || !storeJson.ok) {
                setErrorMsg(storeJson.message || 'Could not save passkey.');
                toast.error(storeJson.message || 'Could not save passkey.');
                return;
            }

            setPasskeyName('');
            toast.success(`Passkey "${trimmedName}" registered!`);
            router.reload({ only: ['passkeys'] });
        } catch (err) {
            if (err instanceof WebAuthnError && err.code === 'ERROR_CEREMONY_ABORTED') {
                setErrorMsg('Passkey registration was cancelled.');
            } else if (err instanceof Error && err.name === 'NotAllowedError') {
                setErrorMsg('Passkey prompt was cancelled or timed out.');
            } else if (err instanceof Error && err.name === 'InvalidStateError') {
                setErrorMsg('This device already has a passkey registered for this account.');
            } else {
                const message =
                    err instanceof Error
                        ? err.message
                        : 'Passkey registration failed. Make sure you are on localhost or HTTPS.';
                setErrorMsg(message);
                toast.error(message);
            }
        } finally {
            setRegistering(false);
        }
    };

    const handleDeletePasskey = (passkey: PasskeyItem) => {
        if (!window.confirm(`Remove passkey "${passkey.name}"? You will no longer be able to sign in with it.`)) {
            return;
        }

        setDeletingId(passkey.id);
        router.delete(`/settings/passkeys/${passkey.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`Removed passkey "${passkey.name}".`);
            },
            onFinish: () => setDeletingId(null),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Passkeys" />

            <SettingsLayout>
                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title="Passkeys"
                        description="Sign in faster and more securely using Windows Hello, Touch ID, Face ID, or a hardware security key."
                    />

                    {!webAuthnSupported ? (
                        <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                            <div>
                                <p className="font-semibold">Passkeys Not Supported Here</p>
                                <p className="mt-1 text-xs">
                                    Your current browser or connection does not support WebAuthn passkeys. Make sure you are using a modern browser over HTTPS or localhost.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <form
                            onSubmit={handleRegisterPasskey}
                            className="space-y-4 rounded-2xl bg-muted/40 p-5 dark:bg-card"
                        >
                            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                <Fingerprint className="h-4 w-4 text-primary" />
                                Register a New Passkey
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="passkey-name">Device or Key Name</Label>
                                <Input
                                    id="passkey-name"
                                    type="text"
                                    value={passkeyName}
                                    onChange={(e) => setPasskeyName(e.target.value)}
                                    placeholder="e.g., Windows Hello, MacBook Touch ID, YubiKey"
                                    maxLength={100}
                                    disabled={registering}
                                    className="bg-background dark:bg-muted/60"
                                    required
                                />
                            </div>

                            {errorMsg && (
                                <div className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                                    {errorMsg}
                                </div>
                            )}

                            <Button
                                type="submit"
                                disabled={registering || !passkeyName.trim()}
                                className="gap-2"
                            >
                                {registering ? (
                                    <>
                                        <Spinner />
                                        Waiting for device...
                                    </>
                                ) : (
                                    <>
                                        <Plus className="h-4 w-4" />
                                        Add Passkey
                                    </>
                                )}
                            </Button>
                        </form>
                    )}

                    {/* Registered Passkeys List */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-foreground">
                            Registered Passkeys ({passkeys.length})
                        </h3>

                        {passkeys.length === 0 ? (
                            <div className="rounded-2xl bg-muted/40 p-6 text-center text-sm text-muted-foreground dark:bg-card">
                                <KeyRound className="mx-auto mb-2 h-8 w-8 opacity-40" />
                                No passkeys registered yet. Add one above to enable passwordless sign-in.
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {passkeys.map((passkey) => (
                                    <div
                                        key={passkey.id}
                                        className="flex items-center justify-between gap-4 rounded-2xl bg-muted/40 p-4 dark:bg-card"
                                    >
                                        <div className="flex items-start gap-3">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                <ShieldCheck className="h-4 w-4" />
                                            </span>
                                            <div>
                                                <p className="text-sm font-semibold text-foreground">
                                                    {passkey.name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    Added {passkey.created_at ?? 'recently'}
                                                    {passkey.last_used_at
                                                        ? ` • Last used ${passkey.last_used_at}`
                                                        : ' • Never used yet'}
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={deletingId === passkey.id}
                                            onClick={() => handleDeletePasskey(passkey)}
                                            aria-label={`Remove ${passkey.name}`}
                                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                                            title="Remove passkey"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}

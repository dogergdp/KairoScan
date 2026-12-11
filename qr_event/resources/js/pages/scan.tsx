import { Head, Link, router, useForm } from '@inertiajs/react';
import { useCallback, useState } from 'react';
import { ArrowLeft, KeyRound, Moon, QrCode, RefreshCw, Sun } from 'lucide-react';
import { LiveQrCamera } from '@/components/live-qr-camera';
import { PasscodeOtpInput } from '@/components/passcode-otp-input';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';

type ScanTab = 'scan' | 'code';

export default function ScanPage() {
    const [activeTab, setActiveTab] = useState<ScanTab>('scan');
    const [scannerKey, setScannerKey] = useState(0);
    const [redirecting, setRedirecting] = useState(false);
    const [scanHint, setScanHint] = useState<string | null>(null);
    const { resolvedAppearance, updateAppearance } = useAppearance();

    const { data, setData, post, processing, errors } = useForm({
        code: '',
    });

    const toggleTheme = () => {
        updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
    };

    const handleScannedText = useCallback((decodedText: string) => {
        const trimmed = decodedText.trim();
        if (!trimmed) return;

        setScanHint(null);
        setRedirecting(true);

        if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
            try {
                const parsed = new URL(trimmed);
                if (
                    parsed.origin === window.location.origin ||
                    parsed.pathname.startsWith('/qr/') ||
                    parsed.pathname.startsWith('/pass/') ||
                    parsed.pathname.startsWith('/ticket/') ||
                    parsed.pathname.startsWith('/events/')
                ) {
                    router.visit(parsed.pathname + parsed.search + parsed.hash);
                    return;
                }
            } catch {
                // Fall through to pass lookup
            }
        } else if (
            trimmed.startsWith('/qr/') ||
            trimmed.startsWith('/pass/') ||
            trimmed.startsWith('/ticket/') ||
            trimmed.startsWith('/events/')
        ) {
            router.visit(trimmed);
            return;
        }

        // Friendly guidance if a guest scans a staff-only encrypted digital pass QR here
        if (
            trimmed.startsWith('EVQR1:') ||
            (trimmed.length >= 40 && /^[A-Za-z0-9\-_=]+$/.test(trimmed))
        ) {
            setRedirecting(false);
            setScanHint(
                'That is a staff-only digital pass QR. Show it to event staff at the entrance — or switch to Enter Code to open your pass.',
            );
            return;
        }

        router.post(
            '/ticket/lookup',
            { code: trimmed },
            {
                onError: () => {
                    setRedirecting(false);
                },
            },
        );
    }, []);

    const handleRetry = () => {
        setRedirecting(false);
        setScanHint(null);
        setScannerKey((k) => k + 1);
    };

    const handleManualLookup = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.code.trim()) return;
        post('/ticket/lookup');
    };

    return (
        <>
            <Head title="Scan QR — KairoScan" />

            <div className="flex min-h-screen flex-col justify-between bg-background p-4 text-foreground sm:p-8">
                {/* Top bar */}
                <header className="mx-auto flex w-full max-w-2xl items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 rounded-full bg-muted px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted/80"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                    </Link>

                    <div className="flex items-center gap-2.5">
                        <div className="flex items-center gap-2">
                            <img src="/images/app-logo.svg" alt="KairoScan Logo" className="h-8 w-8 rounded-lg" />
                            <span className="text-base font-extrabold tracking-tight text-foreground">KairoScan</span>
                        </div>
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label="Toggle light or dark mode"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground transition-colors hover:bg-muted/80"
                        >
                            {resolvedAppearance === 'dark' ? (
                                <Sun className="h-3.5 w-3.5" />
                            ) : (
                                <Moon className="h-3.5 w-3.5" />
                            )}
                        </button>
                    </div>
                </header>

                {/* Main Scanner / Code Entry Card */}
                <main className="mx-auto my-8 w-full max-w-lg">
                    <div className="rounded-3xl bg-muted/40 p-6 dark:bg-card sm:p-8">
                        {/* Mode Switcher on Top */}
                        <div className="mx-auto mb-6 grid w-full grid-cols-2 gap-1.5 rounded-full bg-background p-1.5 dark:bg-muted">
                            <button
                                type="button"
                                onClick={() => setActiveTab('scan')}
                                className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === 'scan'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <QrCode className="h-4 w-4" />
                                Scan QR
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('code')}
                                className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                                    activeTab === 'code'
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <KeyRound className="h-4 w-4" />
                                Enter Code
                            </button>
                        </div>

                        {errors.code && (
                            <div className="mb-4 rounded-2xl bg-destructive/10 px-4 py-3 text-center text-xs font-medium text-destructive">
                                {errors.code}
                            </div>
                        )}

                        {activeTab === 'scan' ? (
                            <div>
                                <div className="text-center">
                                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                                        Scan Your QR Code
                                    </h1>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Point your camera at an event QR code or your digital pass to jump straight in.
                                    </p>
                                </div>

                                <div className="mt-5">
                                    {redirecting ? (
                                        <div className="flex flex-col items-center justify-center rounded-2xl bg-background/70 p-10 text-center dark:bg-muted/40">
                                            <p className="text-sm font-semibold text-foreground">
                                                QR detected — redirecting...
                                            </p>
                                        </div>
                                    ) : scanHint ? (
                                        <div className="space-y-3 rounded-2xl bg-background/70 p-6 text-center dark:bg-muted/40">
                                            <p className="text-xs leading-relaxed text-muted-foreground">
                                                {scanHint}
                                            </p>
                                            <div className="flex flex-wrap justify-center gap-2">
                                                <Button type="button" onClick={handleRetry} size="sm" className="gap-1.5 rounded-full">
                                                    <RefreshCw className="h-3.5 w-3.5" />
                                                    Scan Another QR
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    size="sm"
                                                    className="rounded-full"
                                                    onClick={() => {
                                                        setScanHint(null);
                                                        setActiveTab('code');
                                                    }}
                                                >
                                                    Enter Code Instead
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <LiveQrCamera
                                                key={scannerKey}
                                                active={activeTab === 'scan' && !redirecting && !scanHint}
                                                onScan={handleScannedText}
                                            />
                                            {errors.code && (
                                                <div className="mt-3 text-center">
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={handleRetry}
                                                        className="gap-1.5 rounded-full"
                                                    >
                                                        <RefreshCw className="h-3.5 w-3.5" />
                                                        Scan Again
                                                    </Button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div>
                                <div className="text-center">
                                    <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                                        Enter Your Pass Code
                                    </h1>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Type the pass code from your event pass to view your details and check in.
                                    </p>
                                </div>

                                <form onSubmit={handleManualLookup} className="mt-6 space-y-5">
                                    <PasscodeOtpInput
                                        value={data.code}
                                        onChange={(formatted) => setData('code', formatted)}
                                        disabled={processing}
                                        autoFocus
                                        idPrefix="scan-passcode"
                                    />
                                    <Button
                                        type="submit"
                                        disabled={
                                            processing ||
                                            data.code.replace(/[^A-Z0-9]/gi, '').length < 8
                                        }
                                        className="h-11 w-full px-6 font-semibold"
                                    >
                                        {processing ? 'Opening...' : 'Open Pass'}
                                    </Button>
                                </form>
                            </div>
                        )}
                    </div>
                </main>

                <footer className="mx-auto w-full max-w-2xl text-center text-xs text-muted-foreground">
                    KairoScan &bull; Fast, Seamless QR Event Check-In
                </footer>
            </div>
        </>
    );
}

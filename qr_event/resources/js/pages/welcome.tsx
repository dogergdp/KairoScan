import { Head, Link, router, usePage } from '@inertiajs/react';
import { Moon, Play, QrCode, ScanLine, ShieldCheck, Sun, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useAppearance } from '@/hooks/use-appearance';

export default function Welcome() {
    const { auth, isAdmin, demoMode } = usePage().props as {
        auth?: { user?: unknown };
        isAdmin?: boolean;
        demoMode?: { enabled?: boolean; resetHours?: number };
    };
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const [demoModalOpen, setDemoModalOpen] = useState(false);
    const [demoBusy, setDemoBusy] = useState<'admin' | 'scanner' | null>(null);

    const toggleTheme = () => {
        updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
    };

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

    const isDemoEnabled = Boolean(demoMode?.enabled);
    const demoResetHours = demoMode?.resetHours ?? 2;

    return (
        <>
            <Head title="Welcome to KairoScan" />

            <div className="flex min-h-screen flex-col justify-between bg-background p-4 text-foreground sm:p-8">
                {/* Minimal top bar */}
                <header className="mx-auto flex w-full max-w-5xl items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label="Toggle light or dark mode"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground transition-colors hover:bg-muted/80"
                    >
                        {resolvedAppearance === 'dark' ? (
                            <Sun className="h-4 w-4" />
                        ) : (
                            <Moon className="h-4 w-4" />
                        )}
                    </button>

                    {Boolean(auth?.user && isAdmin) && (
                        <>
                            <Link
                                href="/admin/scanner"
                                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                            >
                                <QrCode className="h-4 w-4" />
                                Admin Scanner
                            </Link>
                            <Link
                                href="/dashboard"
                                className="inline-flex items-center gap-1.5 rounded-full bg-muted px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted/80"
                            >
                                Dashboard
                            </Link>
                        </>
                    )}
                </header>

                {/* Centered Welcome Screen: Logo -> Welcome + Marketable Tagline -> Scan QR (+ Try Demo) */}
                <main className="mx-auto flex flex-1 flex-col items-center justify-center px-4 text-center">
                    <img
                        src="/images/app-logo.svg"
                        alt="KairoScan Logo"
                        className="h-24 w-24 rounded-3xl shadow-lg sm:h-28 sm:w-28"
                    />

                    <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
                        Welcome to KairoScan
                    </h1>

                    <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                        Seamless QR event check-in and instant digital passes. Scan an event code or your pass to check in and step right in — no sign-up required.
                    </p>

                    <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/scan"
                            className="inline-flex items-center justify-center gap-2.5 rounded-full bg-primary px-10 py-4 text-base font-semibold text-primary-foreground shadow-md transition hover:bg-primary/90 active:scale-[0.99]"
                        >
                            <QrCode className="h-5 w-5" />
                            Scan QR
                        </Link>

                        {isDemoEnabled && (
                            <button
                                type="button"
                                onClick={() => setDemoModalOpen(true)}
                                className="inline-flex items-center justify-center gap-2 rounded-full bg-muted px-8 py-4 text-base font-semibold text-foreground transition hover:bg-muted/80 active:scale-[0.99]"
                            >
                                <Play className="h-4 w-4" />
                                Try Demo
                            </button>
                        )}
                    </div>
                </main>

                <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-muted-foreground">
                    <span>KairoScan &bull; Fast, Seamless QR Event Check-In</span>
                    <span className="hidden sm:inline">&bull;</span>
                    <Link href="/privacy" className="hover:text-foreground hover:underline">
                        Privacy Policy
                    </Link>
                    <Link href="/terms" className="hover:text-foreground hover:underline">
                        Terms of Service
                    </Link>
                </footer>
            </div>

            {isDemoEnabled && (
                <Dialog open={demoModalOpen} onOpenChange={setDemoModalOpen}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Try the KairoScan Live Demo</DialogTitle>
                            <DialogDescription>
                                Pick a role to explore right away. This is a shared public sandbox visible to other demo visitors and resets every{' '}
                                {demoResetHours} {demoResetHours === 1 ? 'hour' : 'hours'} &mdash; please use fake sample data only and never enter real personal or payment information.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3 pt-1">
                            <Button
                                type="button"
                                onClick={() => handleDemoLogin('admin')}
                                disabled={demoBusy !== null}
                                className="h-auto w-full justify-start gap-3 rounded-2xl px-4 py-3.5 text-left"
                            >
                                <ShieldCheck className="h-5 w-5 shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold">
                                        {demoBusy === 'admin' ? 'Signing in...' : 'Demo Admin'}
                                    </p>
                                    <p className="text-xs font-normal opacity-80">
                                        Create events, manage guests, view QR codes &amp; reports
                                    </p>
                                </div>
                            </Button>

                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => handleDemoLogin('scanner')}
                                disabled={demoBusy !== null}
                                className="h-auto w-full justify-start gap-3 rounded-2xl px-4 py-3.5 text-left"
                            >
                                <ScanLine className="h-5 w-5 shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold">
                                        {demoBusy === 'scanner' ? 'Signing in...' : 'Demo QR Scanner'}
                                    </p>
                                    <p className="text-xs font-normal text-muted-foreground">
                                        Entrance scanner view — scan passes &amp; verify payment status
                                    </p>
                                </div>
                            </Button>

                            <div className="rounded-2xl bg-muted/40 p-3.5 dark:bg-muted/30">
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                    <Ticket className="h-3.5 w-3.5" />
                                    Preview Sample Guest Passes
                                </p>
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                    <Link
                                        href="/ticket/DEMO-1001"
                                        className="rounded-full bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
                                    >
                                        Paid Pass (DEMO-1001)
                                    </Link>
                                    <Link
                                        href="/ticket/DEMO-1002"
                                        className="rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-600"
                                    >
                                        Unpaid Pass (DEMO-1002)
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}

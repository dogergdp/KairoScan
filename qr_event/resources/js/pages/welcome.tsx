import { Head, Link, usePage } from '@inertiajs/react';
import { Moon, QrCode, Sun } from 'lucide-react';
import { useAppearance } from '@/hooks/use-appearance';

export default function Welcome() {
    const { auth, isAdmin } = usePage().props as any;
    const { resolvedAppearance, updateAppearance } = useAppearance();

    const toggleTheme = () => {
        updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
    };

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

                    {auth?.user && isAdmin && (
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

                {/* Centered Welcome Screen: Logo -> Welcome + Marketable Tagline -> Scan QR */}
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

                    <div className="mt-8">
                        <Link
                            href="/scan"
                            className="inline-flex items-center justify-center gap-2.5 rounded-full bg-primary px-10 py-4 text-base font-semibold text-primary-foreground shadow-md transition hover:bg-primary/90 active:scale-[0.99]"
                        >
                            <QrCode className="h-5 w-5" />
                            Scan QR
                        </Link>
                    </div>
                </main>

                <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
                    KairoScan &bull; Fast, Seamless QR Event Check-In
                </footer>
            </div>
        </>
    );
}

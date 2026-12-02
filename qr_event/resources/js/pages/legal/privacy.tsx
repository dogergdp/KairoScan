import { Head, Link } from '@inertiajs/react';
import { Shield } from 'lucide-react';
import { BackButton } from '@/components/back-button';

interface PrivacyPageProps {
    appName?: string;
    privacyEmail?: string;
    retentionDays?: number;
}

export default function PrivacyPolicy({
    appName = 'KairoScan',
    privacyEmail = 'privacy@kairoscan.app',
    retentionDays = 30,
}: PrivacyPageProps) {
    return (
        <>
            <Head title={`Privacy Policy — ${appName}`} />

            <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 sm:py-12">
                <div className="mx-auto max-w-3xl space-y-6">
                    <BackButton href="/" label="Back" />

                    <div className="rounded-3xl bg-muted/40 p-6 sm:p-8 dark:bg-card">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground dark:bg-muted">
                                <Shield className="h-5 w-5" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                                    Privacy Policy
                                </h1>
                                <p className="text-xs text-muted-foreground">
                                    {appName} Event Pass &amp; Attendance Platform
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 space-y-6 text-sm leading-relaxed text-muted-foreground">
                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    1. Roles: Event Organizer vs. {appName}
                                </h2>
                                <p>
                                    Each event hosted on {appName} is operated by its assigned Event Organizer (the{' '}
                                    <strong className="text-foreground">Data Controller</strong>). {appName} acts solely as a
                                    technical service provider (<strong className="text-foreground">Data Processor</strong>) to
                                    issue event passes, validate attendance check-ins, and maintain event-scoped records on behalf of
                                    that organizer.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    2. Information We Process
                                </h2>
                                <ul className="list-disc space-y-1 pl-5">
                                    <li>
                                        <strong className="text-foreground">Event Guests:</strong> First name, last name, contact
                                        number, email address, check-in timestamp, walk-in status, and event admission/payment status
                                        for that specific event only. Guests do <strong className="text-foreground">not</strong>{' '}
                                        create user accounts and are never tracked across separate events.
                                    </li>
                                    <li>
                                        <strong className="text-foreground">Admin &amp; Staff Accounts:</strong> Name, email,
                                        contact number, role assignment, optional WebAuthn passkey credentials, and audit logs of
                                        administrative actions.
                                    </li>
                                </ul>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    3. How Guest Information Is Protected
                                </h2>
                                <ul className="list-disc space-y-1 pl-5">
                                    <li>
                                        Digital pass URLs use randomized opaque tokens and never expose guest pass codes in the
                                        address bar, printed ticket card, or downloaded image.
                                    </li>
                                    <li>
                                        Phone numbers and email addresses are masked on public pass views and downloaded pass images.
                                    </li>
                                    <li>
                                        Digital pass QR codes contain an encrypted opaque payload readable only by authorized staff
                                        scanners assigned to that event.
                                    </li>
                                    <li>
                                        Event Organizers are strictly isolated to their own events; only authorized Super Admins
                                        oversee system-wide operations.
                                    </li>
                                </ul>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    4. Retention &amp; Automatic Anonymization
                                </h2>
                                <p>
                                    Digital passes remain accessible online only while an event is active and automatically expire
                                    once the organizer marks the event finished. Guest personal identifiers (name, contact number,
                                    and email) are scheduled for automatic anonymization{' '}
                                    <strong className="text-foreground">{retentionDays} days</strong> after an event is marked
                                    finished, retaining only anonymous aggregate attendance counts. System activity logs are
                                    automatically pruned on a 90-day rolling schedule.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    5. Your Privacy Rights &amp; Contact
                                </h2>
                                <p>
                                    We never sell personal data or use guest details for third-party advertising. Depending on
                                    applicable data protection laws (including the Philippine Data Privacy Act of 2012 / RA 10173
                                    and similar regulations), you may request access, correction, or deletion of your event record by
                                    contacting your Event Organizer or emailing{' '}
                                    <a
                                        href={`mailto:${privacyEmail}`}
                                        className="font-semibold text-foreground underline underline-offset-4"
                                    >
                                        {privacyEmail}
                                    </a>
                                    .
                                </p>
                            </section>
                        </div>

                        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
                            <span>Last updated: {new Date().getFullYear()}</span>
                            <Link href="/terms" className="font-semibold text-foreground hover:underline">
                                View Terms of Service &rarr;
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

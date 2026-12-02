import { Head, Link } from '@inertiajs/react';
import { FileText } from 'lucide-react';
import { BackButton } from '@/components/back-button';

interface TermsPageProps {
    appName?: string;
    privacyEmail?: string;
}

export default function TermsOfService({
    appName = 'KairoScan',
    privacyEmail = 'privacy@kairoscan.app',
}: TermsPageProps) {
    return (
        <>
            <Head title={`Terms of Service — ${appName}`} />

            <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 sm:py-12">
                <div className="mx-auto max-w-3xl space-y-6">
                    <BackButton href="/" label="Back" />

                    <div className="rounded-3xl bg-muted/40 p-6 sm:p-8 dark:bg-card">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground dark:bg-muted">
                                <FileText className="h-5 w-5" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                                    Terms of Service
                                </h1>
                                <p className="text-xs text-muted-foreground">
                                    {appName} Event Pass &amp; Attendance Platform
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 space-y-6 text-sm leading-relaxed text-muted-foreground">
                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    1. Platform Scope
                                </h2>
                                <p>
                                    {appName} provides digital event pass generation, QR check-in, and attendance management software.{' '}
                                    {appName} is <strong className="text-foreground">not</strong> the event organizer, venue
                                    operator, payment processor, or tax receipt issuer. All event schedules, venue entry rules,
                                    pricing, and refund policies are solely the responsibility of the Event Organizer.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    2. Admission Status &amp; Non-Receipt Notice
                                </h2>
                                <p>
                                    Any “Paid” or “Payment Cleared” indicator shown on a digital pass reflects an attendance/admission
                                    status recorded by the Event Organizer. It is{' '}
                                    <strong className="text-foreground">not an official tax receipt or sales invoice</strong>. Guests
                                    requiring an official receipt or refund must request one directly from the Event Organizer.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    3. Event Organizer Responsibilities
                                </h2>
                                <ul className="list-disc space-y-1 pl-5">
                                    <li>
                                        <strong className="text-foreground">Lawful Guest Data:</strong> Organizers who upload CSV
                                        guest lists or manually add guests warrant that they have lawful basis and permission from
                                        those individuals to process their information for the event.
                                    </li>
                                    <li>
                                        <strong className="text-foreground">Uploaded Media:</strong> Organizers are solely
                                        responsible for ensuring uploaded event banners and descriptions do not infringe copyrights,
                                        trademarks, or applicable laws.
                                    </li>
                                    <li>
                                        <strong className="text-foreground">Account Security:</strong> Organizers must protect their
                                        admin, staff, and scanner credentials and revoke access when personnel change.
                                    </li>
                                </ul>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    4. Acceptable Use &amp; Availability
                                </h2>
                                <p>
                                    You agree not to attempt to bypass rate limits, reverse-engineer encrypted QR passes, scrape
                                    pass codes, upload malicious files, or disrupt event check-in operations. The service is provided
                                    on an “as-is” and “as-available” basis; to the maximum extent permitted by law, {appName} is not
                                    liable for indirect or consequential damages arising from venue connectivity, device failures, or
                                    organizer disputes.
                                </p>
                            </section>

                            <section className="space-y-2">
                                <h2 className="text-base font-bold text-foreground">
                                    5. Contact
                                </h2>
                                <p>
                                    Questions regarding these terms or data compliance can be directed to{' '}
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
                            <Link href="/privacy" className="font-semibold text-foreground hover:underline">
                                View Privacy Policy &rarr;
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

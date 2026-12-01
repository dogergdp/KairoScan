import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Calendar, KeyRound, MapPin } from 'lucide-react';
import { BackButton } from '@/components/back-button';
import InputError from '@/components/input-error';
import { PasscodeOtpInput } from '@/components/passcode-otp-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface CodeEntryProps {
    event: {
        id: number;
        name: string;
        date: string;
        location: string;
        checkin_mode: 'qr_ticket' | 'code_checkin';
        allow_self_registration?: boolean;
    };
    qrToken: string;
    qrName: string;
}

export default function TicketCodeEntry({ event, qrToken, qrName }: CodeEntryProps) {
    const { flash } = usePage().props as {
        flash?: { success?: string; issued_passcode?: string };
    };
    const { data, setData, post, processing, errors } = useForm({
        code: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.code.trim()) return;
        post(`/qr/${qrToken}/verify-code`);
    };

    return (
        <>
            <Head title={`Enter Pass Code — ${event.name}`} />

            <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground">
                <div className="mb-4 flex w-full max-w-md justify-start">
                    <BackButton href="/scan" />
                </div>
                <div className="w-full max-w-md rounded-3xl bg-muted/40 p-6 dark:bg-card sm:p-8">
                    <div className="mb-6 text-center">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-background text-foreground dark:bg-muted">
                            <KeyRound className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                            {qrName || 'Event Check-In'}
                        </p>
                        <h1 className="mt-1 text-2xl font-extrabold text-foreground">{event.name}</h1>
                        <div className="mt-2 flex items-center justify-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {event.date || 'To be announced'}
                            </span>
                            <span className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {event.location || 'To be announced'}
                            </span>
                        </div>
                    </div>

                    {flash?.issued_passcode && (
                        <div className="mb-5 rounded-2xl bg-emerald-500/15 p-4 text-center">
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                Registration complete! Here is your pass code:
                            </p>
                            <code className="mt-1 block font-mono text-2xl font-extrabold tracking-widest text-foreground">
                                {flash.issued_passcode}
                            </code>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                                Enter it below to confirm your attendance.
                            </p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid gap-3">
                            <Label className="text-center">Enter Your Event Pass Code</Label>
                            <PasscodeOtpInput
                                value={data.code}
                                onChange={(formatted) => setData('code', formatted)}
                                disabled={processing}
                                autoFocus
                                idPrefix="event-passcode"
                            />
                            <p className="text-center text-[11px] text-muted-foreground">
                                Enter the 8-character pass code from your digital event pass.
                            </p>
                            <InputError message={errors.code} className="text-center" />
                        </div>

                        <Button
                            type="submit"
                            disabled={
                                processing ||
                                data.code.replace(/[^A-Z0-9]/gi, '').length < 8
                            }
                            className="h-11 w-full font-semibold"
                        >
                            {processing ? 'Verifying Code...' : 'Open My Pass'}
                        </Button>
                    </form>

                    {event.allow_self_registration !== false && (
                        <div className="mt-6 space-y-2 border-t border-border pt-4 text-center">
                            <p className="text-xs text-muted-foreground">Don't have a pass code yet?</p>
                            <Link
                                href={`/events/${event.id}/register?walk_in=1&qr_token=${encodeURIComponent(qrToken)}`}
                                className="inline-flex w-full items-center justify-center rounded-full bg-background px-5 py-2.5 text-xs font-semibold text-foreground transition hover:bg-muted dark:bg-muted"
                            >
                                Register as Walk-In
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

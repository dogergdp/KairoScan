import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import { BackButton } from '@/components/back-button';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatTime12Hour } from '@/utils/dateUtils';

interface EventInfo {
    id: number;
    name: string;
    date: string | null;
    start_time: string | null;
    end_time: string | null;
    location: string | null;
    description: string | null;
    banner_image?: string | null;
    banner_url?: string;
    is_finished: boolean;
    checkin_mode: 'qr_ticket' | 'code_checkin' | 'manual_only';
    allow_self_registration?: boolean;
}

export default function TicketRegister({
    event,
    isWalkIn = false,
    qrToken = null,
}: {
    event: EventInfo;
    isWalkIn?: boolean;
    qrToken?: string | null;
}) {
    const pageProps = usePage().props as {
        demoMode?: { enabled?: boolean; resetHours?: number };
    };
    const isDemoEnabled = Boolean(pageProps.demoMode?.enabled);
    const demoResetHours = pageProps.demoMode?.resetHours ?? 2;

    const { data, setData, post, processing, errors } = useForm({
        first_name: '',
        last_name: '',
        contact_number: '',
        email: '',
        is_walk_in: isWalkIn,
        qr_token: qrToken ?? '',
        data_privacy_consent: false,
    });

    const bannerUrl =
        event.banner_url ||
        (event.banner_image ? `/storage/${event.banner_image}` : '/images/default-event.svg');

    const timeLabel = event.start_time
        ? `${formatTime12Hour(event.start_time)}${event.end_time ? ` – ${formatTime12Hour(event.end_time)}` : ''}`
        : 'To be announced';

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/events/${event.id}/register`);
    };

    return (
        <>
            <Head title={`Get Your Event Pass — ${event.name}`} />

            <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 py-10 text-foreground">
                <div className="mb-4 flex w-full max-w-lg justify-start">
                    <BackButton href="/scan" />
                </div>

                <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-muted/40 shadow-lg dark:bg-card">
                    {/* Event Banner Header */}
                    <div className="relative h-44 w-full overflow-hidden sm:h-52">
                        <img
                            src={bannerUrl}
                            alt={event.name}
                            className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                        <div className="absolute inset-x-6 bottom-5 text-white">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                                <Ticket className="h-3.5 w-3.5" />
                                {isWalkIn ? 'Walk-In Registration' : 'Instant Digital Pass'}
                            </span>
                            <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">
                                {event.name}
                            </h1>
                            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/85">
                                <span className="flex items-center gap-1">
                                    <Calendar className="h-3.5 w-3.5" />
                                    {event.date || 'To be announced'}
                                </span>
                                <span className="flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {timeLabel}
                                </span>
                                <span className="flex items-center gap-1">
                                    <MapPin className="h-3.5 w-3.5" />
                                    {event.location || 'To be announced'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Registration Form Body */}
                    <div className="p-6 sm:p-8">
                        {event.is_finished ? (
                            <div className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                                This event has ended and is no longer accepting new registrations.
                            </div>
                        ) : event.allow_self_registration === false ? (
                            <div className="space-y-3 rounded-2xl bg-background/80 p-5 text-center dark:bg-muted/50">
                                <p className="text-sm font-semibold text-foreground">
                                    Invite-Only Event
                                </p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Guests for this event are added directly by the event organizer. Already have a pass code?
                                </p>
                                <Link
                                    href="/scan"
                                    className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                                >
                                    Scan QR or Open Pass
                                </Link>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="space-y-4">
                                {isDemoEnabled && (
                                    <div className="rounded-2xl bg-amber-500/15 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                                        <strong className="font-semibold">Shared Demo Sandbox:</strong>{' '}
                                        Details entered here may be visible to other demo visitors and reset automatically every{' '}
                                        {demoResetHours} {demoResetHours === 1 ? 'hour' : 'hours'}. Please use fake/sample info only.
                                    </div>
                                )}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="first_name">First Name *</Label>
                                        <Input
                                            id="first_name"
                                            value={data.first_name}
                                            onChange={(e) => setData('first_name', e.target.value)}
                                            placeholder="e.g. Alex"
                                            className="bg-background dark:bg-muted/60"
                                            required
                                        />
                                        <InputError message={errors.first_name} />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="last_name">Last Name *</Label>
                                        <Input
                                            id="last_name"
                                            value={data.last_name}
                                            onChange={(e) => setData('last_name', e.target.value)}
                                            placeholder="e.g. Rivera"
                                            className="bg-background dark:bg-muted/60"
                                            required
                                        />
                                        <InputError message={errors.last_name} />
                                    </div>
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="contact_number">Contact Number *</Label>
                                    <Input
                                        id="contact_number"
                                        type="tel"
                                        value={data.contact_number}
                                        onChange={(e) => setData('contact_number', e.target.value)}
                                        placeholder="e.g. 09171234567"
                                        className="bg-background dark:bg-muted/60"
                                        required
                                    />
                                    <InputError message={errors.contact_number} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="email">Email *</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder="alex@example.com"
                                        className="bg-background dark:bg-muted/60"
                                        required
                                    />
                                    <InputError message={errors.email} />
                                </div>

                                <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-muted-foreground">
                                    <input
                                        type="checkbox"
                                        checked={data.data_privacy_consent}
                                        onChange={(e) => setData('data_privacy_consent', e.target.checked)}
                                        className="mt-0.5 h-4 w-4"
                                        required
                                    />
                                    <span>
                                        I consent to my details being used solely for this event pass and attendance check-in, in accordance with the{' '}
                                        <Link href="/privacy" className="font-semibold text-foreground underline underline-offset-2">
                                            Privacy Policy
                                        </Link>{' '}
                                        and{' '}
                                        <Link href="/terms" className="font-semibold text-foreground underline underline-offset-2">
                                            Terms of Service
                                        </Link>
                                        . No account will be created.
                                    </span>
                                </label>
                                <InputError message={errors.data_privacy_consent} />

                                <Button
                                    type="submit"
                                    disabled={processing || !data.data_privacy_consent}
                                    className="h-11 w-full font-semibold"
                                >
                                    {processing ? 'Creating Your Pass...' : 'Get My Event Pass'}
                                </Button>

                                <div className="pt-2 text-center text-xs text-muted-foreground">
                                    Already have a pass code?{' '}
                                    <Link href="/scan" className="font-semibold text-primary hover:underline">
                                        Open your pass here
                                    </Link>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

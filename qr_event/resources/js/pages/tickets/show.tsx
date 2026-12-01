import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    BadgeCheck,
    Calendar,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Copy,
    Download,
    MapPin,
    Pencil,
    QrCode,
    ShieldCheck,
    Ticket as TicketIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BackButton } from '@/components/back-button';
import { DigitalPassCard } from '@/components/digital-pass-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CheckinMode } from '@/pages/events/components/CheckinModePicker';
import { formatTime12Hour } from '@/utils/dateUtils';
import { downloadConsistentPassImage } from '@/utils/downloadPassImage';

interface TicketData {
    id: number;
    event_id: number;
    ticket_code: string;
    pass_token?: string | null;
    qr_payload: string | null;
    ticket_expires_at: string | null;
    is_expired: boolean;
    first_name: string;
    last_name: string;
    full_name: string;
    contact_number: string | null;
    email: string | null;
    is_attended: boolean;
    attended_time: string | null;
    attended_time_formatted: string | null;
    is_walk_in: boolean;
    is_paid: boolean;
    amount_paid: string | number | null;
    payment_type: string | null;
    payment_remarks: string | null;
    event: {
        id: number;
        name: string;
        date: string | null;
        start_time: string | null;
        end_time: string | null;
        location: string | null;
        description: string | null;
        banner_image: string | null;
        banner_url?: string;
        is_ongoing: boolean;
        is_finished: boolean;
        checkin_mode: CheckinMode;
        is_paid?: boolean;
    };
}

interface TicketShowProps {
    ticket: TicketData;
    fromCheckin?: boolean;
    hasVerifiedCheckinSession?: boolean;
    isAdmin?: boolean;
    userCapabilities?: {
        canManageAttendees: boolean;
        canManagePayments: boolean;
        canMarkAttendance: boolean;
        canOverrideUnpaidCheckIn?: boolean;
        canEditTicket?: boolean;
        isSuperAdmin: boolean;
    } | null;
}

export default function TicketShow({
    ticket,
    fromCheckin = false,
    hasVerifiedCheckinSession = false,
    isAdmin = false,
    userCapabilities = null,
}: TicketShowProps) {
    const { flash } = usePage().props as {
        flash?: { success?: string; error?: string; issued_passcode?: string };
    };
    const qrCanvasRef = useRef<HTMLCanvasElement>(null);
    const [downloading, setDownloading] = useState(false);
    const [adminAmount, setAdminAmount] = useState(String(ticket.amount_paid ?? 0));
    const [adminPaymentType, setAdminPaymentType] = useState(ticket.payment_type ?? 'cash');
    const [adminBusy, setAdminBusy] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        data_privacy_consent: false,
    });

    const editForm = useForm({
        first_name: ticket.first_name ?? '',
        last_name: ticket.last_name ?? '',
        contact_number: ticket.contact_number ?? '',
        email: ticket.email ?? '',
        is_walk_in: Boolean(ticket.is_walk_in),
    });

    useEffect(() => {
        editForm.setData({
            first_name: ticket.first_name ?? '',
            last_name: ticket.last_name ?? '',
            contact_number: ticket.contact_number ?? '',
            email: ticket.email ?? '',
            is_walk_in: Boolean(ticket.is_walk_in),
        });
    }, [ticket.first_name, ticket.last_name, ticket.contact_number, ticket.email, ticket.is_walk_in]);

    const checkinMode: CheckinMode = ticket.event?.checkin_mode ?? 'qr_ticket';
    const isCodeCheckinMode = checkinMode === 'code_checkin';
    const isManualOnlyMode = checkinMode === 'manual_only';
    const isPaidEvent = Boolean(ticket.event?.is_paid);
    const isUnpaidOnPaidEvent = isPaidEvent && !ticket.is_paid;
    const isPaymentCleared = !isPaidEvent || ticket.is_paid;
    const canOverrideUnpaid = Boolean(
        userCapabilities?.canOverrideUnpaidCheckIn ||
            userCapabilities?.canManagePayments ||
            userCapabilities?.isSuperAdmin,
    );
    const canEditDetails = Boolean(
        userCapabilities?.canEditTicket ||
            userCapabilities?.canManagePayments ||
            userCapabilities?.isSuperAdmin,
    );
    const showAdminSidebar = Boolean(isAdmin && userCapabilities);

    const dateLabel = ticket.event.date || 'To be announced';
    const timeLabel = ticket.event.start_time
        ? `${formatTime12Hour(ticket.event.start_time)}${ticket.event.end_time ? ` – ${formatTime12Hour(ticket.event.end_time)}` : ''}`
        : 'To be announced';
    const locationLabel = ticket.event.location || 'To be announced';

    const bannerUrl =
        ticket.event.banner_url ||
        (ticket.event.banner_image ? `/storage/${ticket.event.banner_image}` : '/images/default-event.svg');

    const copyCode = () => {
        navigator.clipboard.writeText(ticket.ticket_code);
        toast.success('Pass code copied');
    };

    const downloadQrTicketImage = async () => {
        if (!qrCanvasRef.current) {
            toast.error('QR code is not ready yet');
            return;
        }

        setDownloading(true);
        try {
            await downloadConsistentPassImage(qrCanvasRef.current, {
                eventName: ticket.event.name,
                bannerUrl,
                dateLabel,
                timeLabel,
                locationLabel,
                fullName: ticket.full_name,
                lastName: ticket.last_name,
                contactNumber: ticket.contact_number,
                email: ticket.email,
                isPaidEvent,
                isPaid: ticket.is_paid,
                amountPaid: ticket.amount_paid,
                paymentType: ticket.payment_type,
                isAttended: ticket.is_attended,
                attendedTimeFormatted: ticket.attended_time_formatted,
                isExpired: ticket.is_expired,
                checkinMode,
            });
            toast.success('Digital pass downloaded');
        } catch {
            toast.error('Could not generate pass image. Please try again.');
        } finally {
            setDownloading(false);
        }
    };

    const handleSelfCheckIn = (e: React.FormEvent) => {
        e.preventDefault();
        const endpoint = ticket.pass_token
            ? `/pass/${ticket.pass_token}/checkin`
            : `/ticket/${ticket.ticket_code}/checkin`;
        post(endpoint, {
            preserveScroll: true,
        });
    };

    const handleSaveGuestDetails = (e: React.FormEvent) => {
        e.preventDefault();
        editForm.patch(`/admin/tickets/${ticket.id}`, {
            preserveScroll: true,
            onSuccess: () => toast.success('Guest details saved'),
        });
    };

    const handleAdminCheckIn = (checkedIn: boolean) => {
        setAdminBusy(true);
        router.post(
            `/admin/tickets/${ticket.id}/checkin`,
            { is_attended: checkedIn },
            {
                preserveScroll: true,
                onFinish: () => setAdminBusy(false),
            },
        );
    };

    const handleAdminMarkPaid = (paid: boolean) => {
        setAdminBusy(true);
        router.post(
            `/admin/tickets/${ticket.id}/payment`,
            {
                is_paid: paid,
                amount_paid: paid ? Number(adminAmount || 0) : null,
                payment_type: adminPaymentType || 'cash',
            },
            {
                preserveScroll: true,
                onFinish: () => setAdminBusy(false),
            },
        );
    };

    // Guest-facing expired state once event is marked finished
    if (ticket.event.is_finished && !isAdmin) {
        return (
            <>
                <Head title={`Event Ended — ${ticket.event.name}`} />
                <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground">
                    <div className="mb-4 flex w-full max-w-md justify-start">
                        <BackButton href="/scan" label="Back to Scanner" />
                    </div>
                    <div className="w-full max-w-md overflow-hidden rounded-3xl bg-muted/40 shadow-lg dark:bg-card">
                        <div className="relative h-40 w-full overflow-hidden">
                            <img
                                src={bannerUrl}
                                alt={ticket.event.name}
                                className="h-full w-full object-cover grayscale"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                            <div className="absolute inset-x-6 bottom-4 text-white">
                                <span className="inline-flex rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                                    Event Ended
                                </span>
                                <h1 className="mt-1 text-xl font-extrabold">{ticket.event.name}</h1>
                            </div>
                        </div>
                        <div className="space-y-4 p-6 text-center">
                            <p className="text-sm font-semibold text-foreground">
                                This event pass is no longer active.
                            </p>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                Digital passes are only available online until the event finishes. Thank you for joining {ticket.event.name}!
                            </p>
                            <Link
                                href="/scan"
                                className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                            >
                                Return to KairoScan
                            </Link>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    const renderCodeCheckInExperience = () => {
        // 1. PAID EVENT + UNPAID: Unmistakable Bright Orange Screen for Overseers
        if (isUnpaidOnPaidEvent) {
            return (
                <div className="overflow-hidden rounded-3xl bg-orange-500/10 shadow-xl ring-2 ring-orange-500 dark:bg-orange-950/30">
                    {/* Bright Orange Header Bar */}
                    <div className="bg-orange-500 px-6 py-6 text-center text-white">
                        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/20">
                            <AlertTriangle className="h-8 w-8 text-white" />
                        </div>
                        <p className="text-xs font-extrabold uppercase tracking-widest text-white/90">
                            Action Required Before Entry
                        </p>
                        <h1 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">
                            Unpaid — Proceed to Payment Counter
                        </h1>
                        <p className="mx-auto mt-2 max-w-md text-xs text-white/95 sm:text-sm">
                            Payment has not been cleared yet. Please settle your fee at the payment counter, then reload this page to confirm attendance.
                        </p>
                    </div>

                    {/* Event Banner Strip */}
                    <div className="relative h-32 w-full overflow-hidden">
                        <img src={bannerUrl} alt={ticket.event.name} className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                        <div className="absolute inset-x-6 bottom-3 flex items-end justify-between gap-2 text-white">
                            <p className="text-lg font-extrabold">{ticket.event.name}</p>
                            <span className="rounded-full bg-orange-500 px-3 py-0.5 text-[11px] font-extrabold uppercase">
                                Unpaid
                            </span>
                        </div>
                    </div>

                    {/* Guest Info */}
                    <div className="space-y-4 p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                                    Guest Name
                                </p>
                                <h2 className="mt-0.5 text-2xl font-extrabold text-foreground">
                                    {ticket.full_name}
                                </h2>
                            </div>
                            <span className="rounded-full bg-orange-500/20 px-3.5 py-1 text-xs font-bold text-orange-700 dark:text-orange-300">
                                {ticket.is_walk_in ? 'Walk-In' : 'Pre-Registered'}
                            </span>
                        </div>

                        <div className="space-y-1.5 rounded-2xl bg-background/80 p-4 text-sm dark:bg-muted/40">
                            <p className="flex items-center gap-2 text-foreground">
                                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span>{dateLabel}</span>
                            </p>
                            <p className="flex items-center gap-2 text-muted-foreground">
                                <Clock className="h-4 w-4 shrink-0" />
                                <span>{timeLabel}</span>
                            </p>
                            <p className="flex items-center gap-2 text-muted-foreground">
                                <MapPin className="h-4 w-4 shrink-0" />
                                <span>{locationLabel}</span>
                            </p>
                        </div>

                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => router.reload()}
                            className="w-full font-semibold"
                        >
                            Refresh Payment Status
                        </Button>
                    </div>
                </div>
            );
        }

        // 2. CHECKED IN: Special Overseer-Recognizable Entry Ticket (NO QR Needed!)
        if (ticket.is_attended) {
            return (
                <div className="overflow-hidden rounded-3xl bg-muted/40 shadow-xl ring-2 ring-emerald-500 dark:bg-card">
                    {/* Unmistakable Bright Green Entry Seal */}
                    <div className="bg-emerald-600 px-6 py-7 text-center text-white">
                        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/20">
                            <BadgeCheck className="h-10 w-10 text-white" />
                        </div>
                        <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-100">
                            Verified Event Entry Pass
                        </p>
                        <h1 className="mt-1 text-2xl font-black uppercase tracking-tight sm:text-3xl">
                            Confirmed — Cleared for Entry
                        </h1>
                        <p className="mt-1.5 text-xs font-medium text-emerald-100">
                            Show this screen to the entrance overseer to proceed inside.
                        </p>
                    </div>

                    {/* Event Banner */}
                    <div className="relative h-36 w-full overflow-hidden">
                        <img src={bannerUrl} alt={ticket.event.name} className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                        <div className="absolute inset-x-6 bottom-4 flex flex-wrap items-end justify-between gap-2 text-white">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                                    Event
                                </p>
                                <p className="text-xl font-extrabold">{ticket.event.name}</p>
                            </div>
                            <span className="rounded-full bg-emerald-500 px-3.5 py-1 text-xs font-extrabold uppercase text-white">
                                Checked In
                            </span>
                        </div>
                    </div>

                    {/* Guest & Check-In Details */}
                    <div className="space-y-4 p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                                    Attendee
                                </p>
                                <h2 className="mt-0.5 text-3xl font-extrabold tracking-tight text-foreground">
                                    {ticket.full_name}
                                </h2>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground dark:bg-muted/60">
                                    {ticket.is_walk_in ? 'Walk-In' : 'Pre-Registered'}
                                </span>
                                {isPaidEvent && (
                                    <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                                        Paid
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-background/80 p-4 text-sm sm:grid-cols-2 dark:bg-muted/40">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Checked In At
                                </p>
                                <p className="mt-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                                    {ticket.attended_time_formatted ?? 'Just now'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Venue
                                </p>
                                <p className="mt-0.5 font-medium text-foreground">{locationLabel}</p>
                            </div>
                        </div>
                    </div>
                </div>
            );
        }

        // 3. NOT YET CHECKED IN (Free or Paid): Confirm Attendance Checkbox Screen
        return (
            <div className="overflow-hidden rounded-3xl bg-muted/40 shadow-lg dark:bg-card">
                <div className="relative h-44 w-full overflow-hidden sm:h-48">
                    <img src={bannerUrl} alt={ticket.event.name} className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                    <div className="absolute inset-x-6 bottom-4 text-white">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                            Event Attendance Check-In
                        </p>
                        <h1 className="mt-0.5 text-2xl font-extrabold sm:text-3xl">{ticket.event.name}</h1>
                    </div>
                </div>

                <div className="space-y-5 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                                Welcome
                            </p>
                            <h2 className="mt-0.5 text-2xl font-extrabold text-foreground">
                                {ticket.full_name}
                            </h2>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground dark:bg-muted/60">
                                {ticket.is_walk_in ? 'Walk-In' : 'Pre-Registered'}
                            </span>
                            {isPaidEvent && ticket.is_paid && (
                                <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                                    Paid
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5 rounded-2xl bg-background/70 p-4 text-sm dark:bg-muted/40">
                        <p className="flex items-center gap-2 text-foreground">
                            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span>{dateLabel}</span>
                        </p>
                        <p className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="h-4 w-4 shrink-0" />
                            <span>{timeLabel}</span>
                        </p>
                        <p className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="h-4 w-4 shrink-0" />
                            <span>{locationLabel}</span>
                        </p>
                    </div>

                    {isPaymentCleared && !ticket.is_expired && !ticket.event.is_finished && hasVerifiedCheckinSession ? (
                        <form
                            onSubmit={handleSelfCheckIn}
                            className="space-y-4 rounded-2xl bg-background p-5 dark:bg-muted/40"
                        >
                            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                                <TicketIcon className="h-4 w-4" />
                                {fromCheckin ? 'Confirm Your Attendance' : 'Ready to Check In'}
                            </div>
                            <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
                                <input
                                    type="checkbox"
                                    checked={data.data_privacy_consent}
                                    onChange={(e) => setData('data_privacy_consent', e.target.checked)}
                                    className="mt-0.5 h-5 w-5 shrink-0"
                                    required
                                />
                                <span>
                                    I confirm that I am attending <strong>{ticket.event.name}</strong> today.
                                </span>
                            </label>
                            <Button
                                type="submit"
                                disabled={processing || !data.data_privacy_consent}
                                className="h-11 w-full text-sm font-semibold"
                            >
                                {processing ? 'Confirming...' : 'Confirm Attendance & Get Entry Pass'}
                            </Button>
                        </form>
                    ) : (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-background/70 p-4 text-xs text-muted-foreground dark:bg-muted/40">
                            <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                            <p>
                                {ticket.is_expired
                                    ? 'This pass has expired and can no longer be checked in.'
                                    : 'At the venue entrance, scan the Event Check-In QR code and enter your pass code to confirm attendance and receive your entry screen.'}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <>
            <Head title={`Event Pass — ${ticket.event.name}`} />

            <div className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
                <div className={`mx-auto space-y-5 ${showAdminSidebar ? 'max-w-6xl' : 'max-w-3xl'}`}>
                    {/* Top navigation bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <BackButton
                            href={isAdmin ? `/events/${ticket.event.id}/attendees` : '/scan'}
                            label={isAdmin ? 'Back to Passes' : 'Back to Scanner'}
                        />
                        {isAdmin && (
                            <div className="flex flex-wrap gap-2">
                                <Link
                                    href="/admin/scanner"
                                    className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                                >
                                    Open Scanner
                                </Link>
                                <Link
                                    href={`/events/${ticket.event.id}`}
                                    className="rounded-full bg-muted px-4 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/80"
                                >
                                    Event Details
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Flash Alerts */}
                    {flash?.success && (
                        <div className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                            {flash.success}
                        </div>
                    )}
                    {flash?.issued_passcode && !isCodeCheckinMode && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground dark:bg-card">
                            <span>
                                Save your access code to reopen this digital pass online later:{' '}
                                <code className="ml-1 font-mono text-sm font-extrabold text-foreground">
                                    {flash.issued_passcode}
                                </code>
                            </span>
                            <button
                                type="button"
                                onClick={copyCode}
                                className="inline-flex items-center gap-1 rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground transition hover:bg-muted"
                            >
                                <Copy className="h-3 w-3" />
                                Copy
                            </button>
                        </div>
                    )}
                    {(errors as any).checkin && (
                        <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
                            {(errors as any).checkin}
                        </div>
                    )}

                    {/* Main Split Layout: Pass on Left, Admin Tools on Right (Desktop) */}
                    <div
                        className={
                            showAdminSidebar
                                ? 'grid grid-cols-1 items-start gap-6 lg:grid-cols-12'
                                : 'block'
                        }
                    >
                        {/* Guest Pass / Check-In Screen */}
                        <div className={showAdminSidebar ? 'lg:col-span-8' : ''}>
                            {isCodeCheckinMode ? (
                                renderCodeCheckInExperience()
                            ) : (
                                <DigitalPassCard
                                    eventName={ticket.event.name}
                                    bannerUrl={bannerUrl}
                                    dateLabel={dateLabel}
                                    timeLabel={timeLabel}
                                    locationLabel={locationLabel}
                                    fullName={ticket.full_name}
                                    contactNumber={ticket.contact_number}
                                    email={ticket.email}
                                    qrValue={ticket.qr_payload}
                                    isPaidEvent={isPaidEvent}
                                    isPaid={ticket.is_paid}
                                    amountPaid={ticket.amount_paid}
                                    paymentType={ticket.payment_type}
                                    isAttended={ticket.is_attended}
                                    isExpired={ticket.is_expired}
                                    checkinMode={checkinMode}
                                    qrCanvasRef={qrCanvasRef}
                                    leftActions={
                                        ticket.qr_payload ? (
                                            <Button
                                                type="button"
                                                onClick={downloadQrTicketImage}
                                                disabled={downloading}
                                                className="w-full gap-2"
                                            >
                                                <Download className="h-4 w-4" />
                                                {downloading ? 'Generating...' : 'Download Pass'}
                                            </Button>
                                        ) : undefined
                                    }
                                    rightFooter={
                                        ticket.is_attended ? (
                                            <div className="flex items-center gap-3 rounded-2xl bg-emerald-500/15 p-4">
                                                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                                                <div>
                                                    <p className="text-sm font-bold text-foreground">
                                                        Attendance Confirmed
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Checked in {ticket.attended_time_formatted ?? 'just now'}.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : isManualOnlyMode ? (
                                            <div className="flex items-start gap-2.5 rounded-2xl bg-background/70 p-4 text-xs text-muted-foreground dark:bg-muted/40">
                                                <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                                                <p>
                                                    <strong className="text-foreground">Manual Check-In Only:</strong>{' '}
                                                    Present your name to event staff at the check-in desk.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="flex items-start gap-2.5 rounded-2xl bg-background/70 p-4 text-xs text-muted-foreground dark:bg-muted/40">
                                                <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                                                <p>
                                                    <strong className="text-foreground">At the entrance:</strong>{' '}
                                                    Present this encrypted QR pass to event staff for instant check-in.
                                                </p>
                                            </div>
                                        )
                                    }
                                />
                            )}
                        </div>

                        {/* Dedicated Admin Tools Panel (Right Side on Desktop, Admin & Super Admin) */}
                        {showAdminSidebar && userCapabilities && (
                            <aside className="space-y-5 rounded-3xl bg-muted/40 p-6 dark:bg-card lg:col-span-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck className="h-5 w-5 text-foreground" />
                                        <h2 className="text-base font-bold text-foreground">Admin Tools</h2>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={copyCode}
                                        title="Copy guest passcode"
                                        className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 font-mono text-xs font-bold text-foreground transition hover:bg-muted dark:bg-muted/60"
                                    >
                                        {ticket.ticket_code}
                                        <Copy className="h-3 w-3 text-muted-foreground" />
                                    </button>
                                </div>

                                {/* Edit Guest Info (Admin / Super Admin Only) */}
                                {canEditDetails && (
                                    <form onSubmit={handleSaveGuestDetails} className="space-y-3.5">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                            <Pencil className="h-3.5 w-3.5" />
                                            Edit Guest Details
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="edit_first_name">First Name</Label>
                                                <Input
                                                    id="edit_first_name"
                                                    value={editForm.data.first_name}
                                                    onChange={(e) =>
                                                        editForm.setData('first_name', e.target.value)
                                                    }
                                                    required
                                                    className="bg-background dark:bg-muted/60"
                                                />
                                                {editForm.errors.first_name && (
                                                    <p className="text-xs text-destructive">
                                                        {editForm.errors.first_name}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="edit_last_name">Last Name</Label>
                                                <Input
                                                    id="edit_last_name"
                                                    value={editForm.data.last_name}
                                                    onChange={(e) =>
                                                        editForm.setData('last_name', e.target.value)
                                                    }
                                                    required
                                                    className="bg-background dark:bg-muted/60"
                                                />
                                                {editForm.errors.last_name && (
                                                    <p className="text-xs text-destructive">
                                                        {editForm.errors.last_name}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="edit_contact_number">Phone Number</Label>
                                            <Input
                                                id="edit_contact_number"
                                                type="tel"
                                                value={editForm.data.contact_number}
                                                onChange={(e) =>
                                                    editForm.setData('contact_number', e.target.value)
                                                }
                                                placeholder="Optional"
                                                className="bg-background dark:bg-muted/60"
                                            />
                                            {editForm.errors.contact_number && (
                                                <p className="text-xs text-destructive">
                                                    {editForm.errors.contact_number}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label htmlFor="edit_email">Email</Label>
                                            <Input
                                                id="edit_email"
                                                type="email"
                                                value={editForm.data.email}
                                                onChange={(e) => editForm.setData('email', e.target.value)}
                                                placeholder="Optional"
                                                className="bg-background dark:bg-muted/60"
                                            />
                                            {editForm.errors.email && (
                                                <p className="text-xs text-destructive">
                                                    {editForm.errors.email}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid gap-1.5">
                                            <Label>Registration Type</Label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {[
                                                    { value: false, label: 'Pre-Registered' },
                                                    { value: true, label: 'Walk-In' },
                                                ].map(({ value, label }) => {
                                                    const isSelected = editForm.data.is_walk_in === value;
                                                    return (
                                                        <button
                                                            key={label}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={isSelected}
                                                            onClick={() => editForm.setData('is_walk_in', value)}
                                                            className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                                                                isSelected
                                                                    ? 'bg-primary text-primary-foreground'
                                                                    : 'bg-background text-foreground hover:bg-muted dark:bg-muted/60'
                                                            }`}
                                                        >
                                                            <span
                                                                aria-hidden="true"
                                                                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 ${
                                                                    isSelected
                                                                        ? 'border-primary-foreground'
                                                                        : 'border-muted-foreground/50'
                                                                }`}
                                                            >
                                                                {isSelected && (
                                                                    <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                                                                )}
                                                            </span>
                                                            {label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={editForm.processing}
                                            className="w-full"
                                        >
                                            {editForm.processing ? 'Saving...' : 'Save Guest Details'}
                                        </Button>
                                    </form>
                                )}

                                {/* Payment Controls (Paid Events Only) */}
                                {isPaidEvent && userCapabilities.canManagePayments && (
                                    <div className="space-y-3 border-t border-border/60 pt-5">
                                        <p className="text-sm font-semibold text-foreground">Payment</p>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="grid gap-1">
                                                <Label htmlFor="admin_amount" className="text-xs text-muted-foreground">
                                                    Amount (PHP)
                                                </Label>
                                                <Input
                                                    id="admin_amount"
                                                    type="number"
                                                    min="0"
                                                    value={adminAmount}
                                                    onChange={(e) => setAdminAmount(e.target.value)}
                                                    className="h-9 bg-background dark:bg-muted/60"
                                                />
                                            </div>
                                            <div className="grid gap-1">
                                                <Label htmlFor="admin_method" className="text-xs text-muted-foreground">
                                                    Method
                                                </Label>
                                                <select
                                                    id="admin_method"
                                                    value={adminPaymentType}
                                                    onChange={(e) => setAdminPaymentType(e.target.value)}
                                                    className="flex h-9 w-full rounded-lg border-0 bg-background px-3 text-sm text-foreground dark:bg-muted/60"
                                                >
                                                    <option value="cash">Cash</option>
                                                    <option value="gcash">GCash</option>
                                                    <option value="bank_transfer">Bank Transfer</option>
                                                    <option value="other">Other</option>
                                                </select>
                                            </div>
                                        </div>
                                        <Button
                                            type="button"
                                            variant={ticket.is_paid ? 'secondary' : 'default'}
                                            disabled={adminBusy}
                                            onClick={() => handleAdminMarkPaid(!ticket.is_paid)}
                                            className="w-full"
                                        >
                                            {ticket.is_paid ? 'Mark as Unpaid' : 'Mark as Paid'}
                                        </Button>
                                    </div>
                                )}

                                {/* Attendance Check-In Controls */}
                                {userCapabilities.canMarkAttendance && (
                                    <div className="space-y-3 border-t border-border/60 pt-5">
                                        <p className="text-sm font-semibold text-foreground">Attendance</p>

                                        {isPaidEvent && !ticket.is_attended && !ticket.is_paid && (
                                            <div className="flex items-start gap-2 rounded-2xl bg-orange-500/15 p-3 text-xs leading-relaxed text-orange-800 dark:text-orange-200">
                                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                                                <span>
                                                    {canOverrideUnpaid
                                                        ? 'Warning: This guest is unpaid. As an admin, you may still check them in if approved.'
                                                        : 'Payment is required before check-in. Only a Super Admin or Admin can check in unpaid guests.'}
                                                </span>
                                            </div>
                                        )}

                                        <Button
                                            type="button"
                                            variant={ticket.is_attended ? 'secondary' : 'default'}
                                            disabled={
                                                adminBusy ||
                                                (isPaidEvent && !ticket.is_attended && !ticket.is_paid && !canOverrideUnpaid)
                                            }
                                            onClick={() => handleAdminCheckIn(!ticket.is_attended)}
                                            className="w-full"
                                        >
                                            {ticket.is_attended ? 'Undo Check-In' : 'Confirm Check-In'}
                                        </Button>
                                    </div>
                                )}
                            </aside>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

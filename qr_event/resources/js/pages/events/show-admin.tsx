import { Head, Link, usePage } from '@inertiajs/react';
import {
    ClipboardCheck,
    Copy,
    CreditCard,
    ExternalLink,
    Info,
    KeyRound,
    Pencil,
    QrCode,
    ScanLine,
    Ticket,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { formatTime12Hour } from '@/utils/dateUtils';
import {
    CHECKIN_METHODS,
    CheckinMethodInfoModal,
    type CheckinMode,
} from './components/CheckinModePicker';

export default function ShowEventAdmin() {
    const { event, userCapabilities, eventStats, flash } = usePage<any>().props;
    const [infoModalOpen, setInfoModalOpen] = useState(false);

    const defaultBanner = '/images/default-event.svg';
    const hasDescription = Boolean(event.description && event.description.trim());
    const checkinMode: CheckinMode = event.checkin_mode ?? 'qr_ticket';
    const activeCheckinMethod = CHECKIN_METHODS[checkinMode] ?? CHECKIN_METHODS.qr_ticket;
    const CheckinIcon =
        checkinMode === 'qr_ticket'
            ? QrCode
            : checkinMode === 'code_checkin'
              ? KeyRound
              : ClipboardCheck;
    const isPaidEvent = Boolean(event.is_paid);
    const allowSelfRegistration = event.allow_self_registration ?? true;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Events', href: '/events' },
        { title: event.name, href: `/events/${event.id}/attendees` },
        { title: 'Event Details', href: `/events/${event.id}` },
    ];

    const copyLink = (path: string, label: string) => {
        navigator.clipboard.writeText(`${window.location.origin}${path}`);
        toast.success(`${label} copied`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={event.name} />

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8">
                {flash?.success && (
                    <div className="rounded-2xl bg-green-500/10 px-4 py-3 text-sm font-medium text-green-700 dark:text-green-300">
                        {flash.success}
                    </div>
                )}

                {/* Banner */}
                <div className="aspect-video max-h-80 w-full overflow-hidden rounded-2xl bg-muted/40">
                    <img
                        src={event.banner_url || (event.banner_image ? `/storage/${event.banner_image}` : defaultBanner)}
                        alt={event.name}
                        className="h-full w-full object-cover"
                    />
                </div>

                {/* Event Details */}
                <div className="rounded-2xl bg-muted/40 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                                    {event.name}
                                </h1>
                                <span className="inline-flex items-center gap-1 rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                                    {isPaidEvent ? (
                                        <>
                                            <CreditCard className="h-3.5 w-3.5" />
                                            Paid Event
                                        </>
                                    ) : (
                                        <>
                                            <Ticket className="h-3.5 w-3.5" />
                                            Free Event
                                        </>
                                    )}
                                </span>
                                {!allowSelfRegistration && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">
                                        Admin-Only Guests
                                    </span>
                                )}
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-3">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Location
                                    </p>
                                    <p className="mt-1 text-base text-foreground">
                                        {event.location || 'To be announced'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Date
                                    </p>
                                    <p className="mt-1 text-base text-foreground">
                                        {event.date || 'To be announced'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Time
                                    </p>
                                    <p className="mt-1 text-base text-foreground">
                                        {event.start_time
                                            ? formatTime12Hour(event.start_time)
                                            : 'To be announced'}
                                        {event.end_time && ` – ${formatTime12Hour(event.end_time)}`}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={`/admin/scanner?event_id=${event.id}`}
                                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                            >
                                <ScanLine className="h-4 w-4" />
                                Scan Passes
                            </Link>
                            {userCapabilities?.canManagePayments && (
                                <Link
                                    href={`/events/${event.id}/edit`}
                                    className="inline-flex items-center gap-2 rounded-full bg-background px-5 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
                                >
                                    <Pencil className="h-4 w-4" />
                                    Edit Event
                                </Link>
                            )}
                        </div>
                    </div>

                    {eventStats && (
                        <div
                            className={`mt-6 grid gap-3 ${
                                isPaidEvent ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
                            }`}
                        >
                            <div className="rounded-xl bg-background/80 p-4">
                                <p className="text-xs text-muted-foreground">Passes Issued</p>
                                <p className="mt-1 text-2xl font-bold text-foreground">
                                    {eventStats.total_tickets}
                                </p>
                            </div>
                            {isPaidEvent && (
                                <div className="rounded-xl bg-background/80 p-4">
                                    <p className="text-xs text-muted-foreground">Paid</p>
                                    <p className="mt-1 text-2xl font-bold text-foreground">
                                        {eventStats.paid}
                                    </p>
                                </div>
                            )}
                            <div className="rounded-xl bg-background/80 p-4">
                                <p className="text-xs text-muted-foreground">Checked In</p>
                                <p className="mt-1 text-2xl font-bold text-foreground">
                                    {eventStats.checked_in}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Read-Only Check-In Method Display */}
                <div className="rounded-2xl bg-muted/40 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-lg font-semibold text-foreground">Check-In Method</h2>
                            <p className="text-xs text-muted-foreground">
                                How guests check in at this event. Check-in method is locked after event creation.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setInfoModalOpen(true)}
                            aria-label={`Learn more about ${activeCheckinMethod.title}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
                        >
                            <Info className="h-3.5 w-3.5" />
                            How it works
                        </button>
                    </div>

                    <div className="flex items-start gap-3 rounded-xl bg-background/80 p-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <CheckinIcon className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-sm font-semibold text-foreground">
                                {activeCheckinMethod.title}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                {activeCheckinMethod.shortDescription}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Guest Registration Link & Event QR Codes */}
                <div className="rounded-2xl bg-muted/40 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                                <QrCode className="h-5 w-5" />
                                Guest Registration &amp; Event QR Codes
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Share the registration link or print/display the event QR codes.
                            </p>
                        </div>
                        {allowSelfRegistration && (
                            <button
                                type="button"
                                onClick={() => copyLink(`/events/${event.id}/register`, 'Guest registration link')}
                                className="inline-flex items-center gap-1.5 rounded-full bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
                            >
                                <Copy className="h-3.5 w-3.5" />
                                Copy Guest Registration Link
                            </button>
                        )}
                    </div>

                    {Array.isArray(event.qr_codes) && event.qr_codes.length > 0 && (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            {event.qr_codes.map((qr: any) => (
                                <div
                                    key={qr.id}
                                    className="flex items-center justify-between rounded-xl bg-background/80 p-4"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">{qr.name}</p>
                                        <p className="text-xs capitalize text-muted-foreground">
                                            {qr.purpose.replace('-', ' ')} • {qr.is_active ? 'Active' : 'Inactive'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => copyLink(`/qr/${qr.token}`, `${qr.name} QR URL`)}
                                            className="rounded-full bg-muted p-2 text-xs text-foreground transition hover:bg-muted/80"
                                            title="Copy QR URL"
                                        >
                                            <Copy className="h-3.5 w-3.5" />
                                        </button>
                                        <Link
                                            href={`/admin/qr/${qr.id}/view`}
                                            className="inline-flex items-center gap-1 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                                        >
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            View QR
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {hasDescription && (
                    <div className="rounded-2xl bg-muted/40 p-6">
                        <h2 className="text-lg font-semibold text-foreground">About This Event</h2>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {event.description}
                        </p>
                    </div>
                )}

                <div className="rounded-2xl bg-muted/40 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                                <Ticket className="h-5 w-5" />
                                {isPaidEvent ? 'Event Passes & Payments' : 'Event Passes'}
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {isPaidEvent
                                    ? 'Manage event passes, import guest CSVs, record payments, and confirm attendance.'
                                    : 'Manage event passes, import guest CSVs, and confirm attendance.'}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={`/events/${event.id}/attendees`}
                                className="inline-flex items-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                            >
                                Manage Event Passes
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            <CheckinMethodInfoModal
                mode={infoModalOpen ? checkinMode : null}
                onClose={() => setInfoModalOpen(false)}
            />
        </AppLayout>
    );
}

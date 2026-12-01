import { Head, Link } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import {
    AlertTriangle,
    Ban,
    Camera,
    CheckCircle2,
    CreditCard,
    ExternalLink,
    QrCode,
    RefreshCw,
    Search,
    ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { BreadcrumbItem } from '@/types';

interface EventOption {
    id: number;
    name: string;
    date: string;
    location: string;
    is_ongoing: boolean;
    checkin_mode: 'qr_ticket' | 'code_checkin';
}

interface DecipheredTicket {
    id: number;
    event_id: number;
    ticket_code: string;
    is_expired: boolean;
    first_name: string;
    last_name: string;
    full_name: string;
    contact_number: string;
    email: string | null;
    age: number | null;
    gender: string | null;
    group_name: string | null;
    is_attended: boolean;
    attended_time_formatted: string | null;
    is_walk_in: boolean;
    is_paid: boolean;
    amount_paid: string | number | null;
    due_amount: number;
    payment_type: string | null;
    team_color: string | null;
    event: {
        id: number;
        name: string;
        date: string | null;
        location: string | null;
        is_paid?: boolean;
    };
}

interface ScannerPageProps {
    events: EventOption[];
    selectedEventId: number | null;
    isScannerOnly?: boolean;
    userCapabilities: {
        canManageAttendees: boolean;
        canManagePayments: boolean;
        canMarkAttendance: boolean;
        canOverrideUnpaidCheckIn?: boolean;
        isSuperAdmin: boolean;
        isScannerOnly?: boolean;
    };
}

const getCsrfToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';

export default function AdminScanner({
    events = [],
    selectedEventId: initialEventId = null,
    isScannerOnly: isScannerOnlyProp = false,
    userCapabilities,
}: ScannerPageProps) {
    const isScannerOnly = Boolean(isScannerOnlyProp || userCapabilities?.isScannerOnly);
    const canOverrideUnpaid = Boolean(
        userCapabilities?.canOverrideUnpaidCheckIn || userCapabilities?.isSuperAdmin,
    );

    const breadcrumbs: BreadcrumbItem[] = isScannerOnly
        ? [{ title: 'QR Ticket Scanner', href: '/admin/scanner' }]
        : [
              { title: 'Dashboard', href: '/dashboard' },
              { title: 'Admin QR Ticket Scanner', href: '/admin/scanner' },
          ];
    const defaultEventId = initialEventId
        ? String(initialEventId)
        : (() => {
              const ongoing = events.find((e) => e.is_ongoing);
              if (ongoing) return String(ongoing.id);
              if (events.length === 1) return String(events[0].id);
              return '';
          })();

    const [selectedEventId, setSelectedEventId] = useState<string>(defaultEventId);
    const [manualInput, setManualInput] = useState('');
    const [cameraActive, setCameraActive] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [scannedResult, setScannedResult] = useState<{
        source: 'encrypted_qr' | 'ticket_code';
        expired: boolean;
        ticket: DecipheredTicket;
    } | null>(null);
    const [paymentAmount, setPaymentAmount] = useState('0');
    const [paymentType, setPaymentType] = useState('cash');

    const scannerRef = useRef<any>(null);
    const lastScannedRef = useRef<string>('');

    const decipherPayload = useCallback(
        async (rawPayload: string) => {
            const payload = rawPayload.trim();
            if (!payload) return;

            setLoading(true);
            setErrorMsg(null);

            try {
                const res = await fetch('/admin/tickets/decipher', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': getCsrfToken(),
                    },
                    body: JSON.stringify({
                        payload,
                        event_id: selectedEventId ? Number(selectedEventId) : null,
                    }),
                });

                const json = await res.json();

                if (!res.ok || !json.found) {
                    setScannedResult(null);
                    setErrorMsg(json.message || 'Could not decipher QR ticket.');
                    toast.error(json.message || 'Invalid QR ticket');
                    return;
                }

                setScannedResult({
                    source: json.source,
                    expired: json.expired,
                    ticket: json.ticket,
                });
                setPaymentAmount(String(json.ticket.amount_paid ?? 0));
                setPaymentType(json.ticket.payment_type || 'cash');
                toast.success(`Deciphered ticket for ${json.ticket.full_name}`);
            } catch {
                setErrorMsg('Network error while deciphering ticket.');
            } finally {
                setLoading(false);
            }
        },
        [selectedEventId],
    );

    useEffect(() => {
        if (!cameraActive) {
            if (scannerRef.current) {
                scannerRef.current.clear?.().catch(() => {});
                scannerRef.current = null;
            }
            return;
        }

        const scanner = new Html5QrcodeScanner(
            'admin-qr-reader',
            {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                rememberLastUsedCamera: true,
                aspectRatio: 1.0,
                videoConstraints: { facingMode: { ideal: 'environment' } },
            },
            false,
        );

        scanner.render(
            (decodedText: string) => {
                const cleaned = decodedText.trim();
                if (cleaned === lastScannedRef.current) return;
                lastScannedRef.current = cleaned;
                setCameraActive(false);
                decipherPayload(cleaned);
            },
            () => {
                // Ignore frame decode errors while scanning
            },
        );

        scannerRef.current = scanner;

        return () => {
            scanner.clear?.().catch(() => {});
            scannerRef.current = null;
        };
    }, [cameraActive, decipherPayload]);

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        lastScannedRef.current = '';
        decipherPayload(manualInput);
    };

    const handleAdminCheckIn = async (markPaidToo = false) => {
        if (!scannedResult) return;
        setActionBusy(true);
        setErrorMsg(null);

        try {
            const res = await fetch(`/admin/tickets/${scannedResult.ticket.id}/checkin`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    is_attended: true,
                    mark_paid: markPaidToo,
                    amount_paid: markPaidToo ? Number(paymentAmount || 0) : undefined,
                    payment_type: markPaidToo ? paymentType : undefined,
                }),
            });

            const json = await res.json();

            if (!res.ok || !json.ok) {
                setErrorMsg(json.message || 'Check-in failed.');
                toast.error(json.message || 'Check-in failed');
                return;
            }

            setScannedResult((prev) => (prev ? { ...prev, ticket: json.ticket } : null));
            toast.success(`${json.ticket.full_name} checked in!`);
        } catch {
            setErrorMsg('Network error during check-in.');
        } finally {
            setActionBusy(false);
        }
    };

    const handleAdminMarkPaid = async () => {
        if (!scannedResult) return;
        setActionBusy(true);
        setErrorMsg(null);

        try {
            const res = await fetch(`/admin/tickets/${scannedResult.ticket.id}/payment`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    is_paid: true,
                    amount_paid: Number(paymentAmount || 0),
                    payment_type: paymentType,
                }),
            });

            const json = await res.json();
            if (!res.ok || !json.ok) {
                setErrorMsg(json.message || 'Payment update failed.');
                return;
            }

            setScannedResult((prev) => (prev ? { ...prev, ticket: json.ticket } : null));
            toast.success('Marked as paid!');
        } catch {
            setErrorMsg('Network error updating payment.');
        } finally {
            setActionBusy(false);
        }
    };

    const resetForNextScan = () => {
        lastScannedRef.current = '';
        setScannedResult(null);
        setErrorMsg(null);
        setManualInput('');
        setCameraActive(true);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin QR Ticket Scanner" />

            <div className="flex flex-1 flex-col gap-6 p-4 max-w-5xl w-full mx-auto">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
                            <QrCode className="h-6 w-6 text-primary" />
                            Admin QR Ticket Scanner
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Scan encrypted guest QR ticket images or type a ticket code to decipher attendee details and confirm check-in.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left: Scanner + Manual Entry */}
                    <div className="lg:col-span-5 space-y-4">
                        <div className="rounded-2xl bg-muted/40 dark:bg-card p-5 space-y-4">
                            <div>
                                <label htmlFor="event-scope" className="block text-xs font-semibold text-muted-foreground mb-1.5">
                                    Filter by Event (optional)
                                </label>
                                <select
                                    id="event-scope"
                                    value={selectedEventId}
                                    onChange={(e) => setSelectedEventId(e.target.value)}
                                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                                >
                                    <option value="">Any active event</option>
                                    {events.map((ev) => (
                                        <option key={ev.id} value={ev.id}>
                                            {ev.name} ({ev.date})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Camera Scanner Toggle */}
                            <div className="space-y-3">
                                {!cameraActive ? (
                                    <Button
                                        type="button"
                                        onClick={() => {
                                            lastScannedRef.current = '';
                                            setCameraActive(true);
                                        }}
                                        className="w-full h-12 gap-2 text-sm font-semibold"
                                    >
                                        <Camera className="h-5 w-5" />
                                        Start Camera QR Scanner
                                    </Button>
                                ) : (
                                    <div className="space-y-2">
                                        <div
                                            id="admin-qr-reader"
                                            className="overflow-hidden rounded-lg border border-border bg-black/5"
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setCameraActive(false)}
                                            className="w-full"
                                        >
                                            Stop Camera
                                        </Button>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="h-px flex-1 bg-border" />
                                <span className="text-xs text-muted-foreground">or type code / USB scan</span>
                                <div className="h-px flex-1 bg-border" />
                            </div>

                            <form onSubmit={handleManualSubmit} className="space-y-2">
                                <Input
                                    value={manualInput}
                                    onChange={(e) => setManualInput(e.target.value)}
                                    placeholder="Pass code (A7K9-M2X4) or scanned QR string"
                                    className="font-mono text-sm"
                                />
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    disabled={loading || !manualInput.trim()}
                                    className="w-full gap-2"
                                >
                                    <Search className="h-4 w-4" />
                                    {loading ? 'Deciphering...' : 'Decipher Ticket'}
                                </Button>
                            </form>
                        </div>
                    </div>

                    {/* Right: Deciphered Attendee Output Screen */}
                    <div className="lg:col-span-7">
                        <div className="rounded-2xl bg-muted/40 dark:bg-card p-6 min-h-[380px] flex flex-col justify-between">
                            {errorMsg && (
                                <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
                                    <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-bold">Verification Failed</p>
                                        <p className="text-xs mt-0.5">{errorMsg}</p>
                                    </div>
                                </div>
                            )}

                            {!scannedResult ? (
                                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center text-muted-foreground">
                                    <QrCode className="h-14 w-14 opacity-25 mb-3" />
                                    <p className="text-base font-semibold text-foreground">Ready to Scan Guest QR Tickets</p>
                                    <p className="mt-1 max-w-sm text-xs">
                                        Point the camera at a guest's encrypted QR pass (or type their pass code) to verify their details, payment status, and check-in controls here.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {/* Verification Header */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                                <ShieldCheck className="h-3.5 w-3.5" />
                                                {scannedResult.source === 'encrypted_qr'
                                                    ? 'Encrypted QR Deciphered'
                                                    : 'Ticket Code Verified'}
                                            </span>
                                            {scannedResult.expired && (
                                                <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                                                    EXPIRED
                                                </span>
                                            )}
                                        </div>
                                        <code className="rounded bg-muted px-2.5 py-1 font-mono text-sm font-bold text-foreground">
                                            {scannedResult.ticket.ticket_code}
                                        </code>
                                    </div>

                                    {/* Guest Name & Details */}
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Attendee Details
                                        </p>
                                        <h2 className="mt-1 text-3xl font-extrabold text-foreground">
                                            {scannedResult.ticket.full_name}
                                        </h2>
                                        <p className="mt-0.5 text-sm font-medium text-primary">
                                            {scannedResult.ticket.event.name}
                                            {scannedResult.ticket.event.date ? ` • ${scannedResult.ticket.event.date}` : ''}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm sm:grid-cols-3">
                                        <div>
                                            <p className="text-xs text-muted-foreground">Contact Number</p>
                                            <p className="font-semibold text-foreground">{scannedResult.ticket.contact_number || '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground">Email</p>
                                            <p className="font-semibold text-foreground break-all">{scannedResult.ticket.email || '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground">Registration</p>
                                            <p className="font-semibold text-foreground">
                                                {scannedResult.ticket.is_walk_in ? 'Walk-In' : 'Pre-Registered'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Payment & Check-In Status */}
                                    <div
                                        className={`grid grid-cols-1 gap-3 ${
                                            scannedResult.ticket.event?.is_paid ? 'sm:grid-cols-2' : ''
                                        }`}
                                    >
                                        {scannedResult.ticket.event?.is_paid && (
                                            <div
                                                className={`rounded-xl border p-3.5 ${
                                                    scannedResult.ticket.is_paid
                                                        ? 'border-green-500/40 bg-green-500/10'
                                                        : 'border-amber-500/50 bg-amber-500/10'
                                                }`}
                                            >
                                                <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                                    <CreditCard className="h-3.5 w-3.5" />
                                                    Payment Status
                                                </p>
                                                <p className="mt-1 text-base font-bold text-foreground">
                                                    {scannedResult.ticket.is_paid
                                                        ? `Paid (₱${scannedResult.ticket.amount_paid ?? 0})`
                                                        : 'Unpaid'}
                                                </p>
                                            </div>
                                        )}

                                        <div
                                            className={`rounded-xl border p-3.5 ${
                                                scannedResult.ticket.is_attended
                                                    ? 'border-green-500/40 bg-green-500/10'
                                                    : 'border-border bg-muted/20'
                                            }`}
                                        >
                                            <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Attendance Status
                                            </p>
                                            <p className="mt-1 text-base font-bold text-foreground">
                                                {scannedResult.ticket.is_attended
                                                    ? `Checked In (${scannedResult.ticket.attended_time_formatted})`
                                                    : 'Not Yet Checked In'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Unpaid Entry Warning / Block Notice (Paid Events Only) */}
                                    {scannedResult.ticket.event?.is_paid &&
                                        !scannedResult.ticket.is_attended &&
                                        !scannedResult.ticket.is_paid && (
                                        <div
                                            className={`rounded-2xl p-4 flex items-start gap-3 text-sm ${
                                                canOverrideUnpaid
                                                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                                                    : 'bg-destructive/15 text-destructive'
                                            }`}
                                        >
                                            {canOverrideUnpaid ? (
                                                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                                            ) : (
                                                <Ban className="h-5 w-5 shrink-0 mt-0.5" />
                                            )}
                                            <div>
                                                <p className="font-bold">
                                                    {canOverrideUnpaid
                                                        ? 'Unpaid Pass — Admin Override Available'
                                                        : 'Entry Blocked — Unpaid Pass'}
                                                </p>
                                                <p className="text-xs mt-0.5 leading-relaxed">
                                                    {canOverrideUnpaid
                                                        ? 'This guest has not paid yet. You can record payment below or override check-in as an Admin.'
                                                        : 'This guest has not paid yet and cannot be checked in. Please direct them to the payment desk before letting them pass.'}
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Quick Payment Inputs for Unpaid Tickets (Paid Events Only) */}
                                    {scannedResult.ticket.event?.is_paid &&
                                        !scannedResult.ticket.is_paid &&
                                        userCapabilities.canManagePayments && (
                                        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 space-y-3">
                                            <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                                Record Payment Before Check-In
                                            </p>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="text-[11px] text-muted-foreground">Amount (PHP)</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={paymentAmount}
                                                        onChange={(e) => setPaymentAmount(e.target.value)}
                                                        className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-[11px] text-muted-foreground">Payment Type</label>
                                                    <select
                                                        value={paymentType}
                                                        onChange={(e) => setPaymentType(e.target.value)}
                                                        className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                                                    >
                                                        <option value="cash">Cash</option>
                                                        <option value="gcash">GCash</option>
                                                        <option value="bank_transfer">Bank Transfer</option>
                                                        <option value="other">Other</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={actionBusy}
                                                    onClick={handleAdminMarkPaid}
                                                    className="flex-1"
                                                >
                                                    Mark Paid Only
                                                </Button>
                                                <Button
                                                    type="button"
                                                    disabled={actionBusy}
                                                    onClick={() => handleAdminCheckIn(true)}
                                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                                >
                                                    Mark Paid &amp; Check In
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Main Check-In / Next Actions */}
                                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                                        {!scannedResult.ticket.is_attended &&
                                            (!scannedResult.ticket.event?.is_paid || scannedResult.ticket.is_paid ? (
                                                <Button
                                                    type="button"
                                                    disabled={actionBusy || scannedResult.expired}
                                                    onClick={() => handleAdminCheckIn(false)}
                                                    className="flex-1 h-11 bg-green-600 hover:bg-green-700 text-white font-semibold"
                                                >
                                                    {actionBusy ? 'Checking In...' : 'Allow Entry / Check In'}
                                                </Button>
                                            ) : canOverrideUnpaid ? (
                                                <Button
                                                    type="button"
                                                    disabled={actionBusy || scannedResult.expired}
                                                    onClick={() => handleAdminCheckIn(false)}
                                                    className="flex-1 h-11 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                                                >
                                                    {actionBusy ? 'Checking In...' : 'Override & Allow Entry'}
                                                </Button>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    disabled
                                                    className="flex-1 h-11 bg-destructive/20 text-destructive font-semibold cursor-not-allowed hover:bg-destructive/20"
                                                >
                                                    <Ban className="h-4 w-4 mr-1.5" />
                                                    Cannot Allow Entry (Unpaid)
                                                </Button>
                                            ))}

                                        {!isScannerOnly && (
                                            <Link
                                                href={`/ticket/${scannedResult.ticket.ticket_code}`}
                                                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-border px-5 text-sm font-medium hover:bg-muted"
                                            >
                                                <ExternalLink className="h-4 w-4" />
                                                Full Ticket
                                            </Link>
                                        )}

                                        <Button
                                            type="button"
                                            variant="secondary"
                                            onClick={resetForNextScan}
                                            className="h-11 gap-1.5"
                                        >
                                            <RefreshCw className="h-4 w-4" />
                                            Scan Next
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

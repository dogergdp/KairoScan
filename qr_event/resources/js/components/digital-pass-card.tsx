import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Mail,
    MapPin,
    Phone,
    QrCode,
    ShieldCheck,
} from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import type { ReactNode, RefObject } from 'react';
import type { CheckinMode } from '@/pages/events/components/CheckinModePicker';

export interface DigitalPassCardProps {
    eventName: string;
    bannerUrl: string;
    dateLabel: string;
    timeLabel: string;
    locationLabel: string;
    fullName: string;
    contactNumber?: string | null;
    email?: string | null;
    qrValue?: string | null;
    isPaidEvent?: boolean;
    isPaid?: boolean;
    amountPaid?: string | number | null;
    paymentType?: string | null;
    isAttended?: boolean;
    isExpired?: boolean;
    checkinMode?: CheckinMode;
    qrCanvasRef?: RefObject<HTMLCanvasElement | null>;
    leftActions?: ReactNode;
    rightFooter?: ReactNode;
    compact?: boolean;
}

export function DigitalPassCard({
    eventName,
    bannerUrl,
    dateLabel,
    timeLabel,
    locationLabel,
    fullName,
    contactNumber,
    email,
    qrValue,
    isPaidEvent = false,
    isPaid = false,
    amountPaid = 0,
    paymentType = null,
    isAttended = false,
    isExpired = false,
    checkinMode = 'qr_ticket',
    qrCanvasRef,
    leftActions,
    rightFooter,
    compact = false,
}: DigitalPassCardProps) {
    const isUnpaidOnPaidEvent = isPaidEvent && !isPaid;

    return (
        <div
            className={`overflow-hidden rounded-3xl shadow-lg ${
                isUnpaidOnPaidEvent
                    ? 'bg-orange-500/10 ring-2 ring-orange-500 dark:bg-orange-950/30'
                    : 'bg-muted/40 dark:bg-card'
            }`}
        >
            {/* Event Banner */}
            <div className={`relative w-full overflow-hidden ${compact ? 'h-36 sm:h-44' : 'h-44 sm:h-52'}`}>
                <img
                    src={bannerUrl}
                    alt={eventName}
                    className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <div className="absolute inset-x-6 bottom-5 flex flex-wrap items-end justify-between gap-3 text-white">
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                            Digital Event Pass
                        </p>
                        <h2
                            className={`mt-0.5 truncate font-extrabold leading-tight ${
                                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                            }`}
                        >
                            {eventName}
                        </h2>
                    </div>
                    <span
                        className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide ${
                            isUnpaidOnPaidEvent
                                ? 'bg-orange-500 text-white'
                                : isAttended
                                  ? 'bg-emerald-600 text-white'
                                  : isExpired
                                    ? 'bg-red-600 text-white'
                                    : 'bg-white text-neutral-950'
                        }`}
                    >
                        {isUnpaidOnPaidEvent
                            ? 'Unpaid'
                            : isAttended
                              ? 'Checked In'
                              : isExpired
                                ? 'Expired'
                                : 'Active Pass'}
                    </span>
                </div>
            </div>

            {/* Bright Orange Unpaid Banner — Immediately Recognizable to Overseers */}
            {isUnpaidOnPaidEvent && (
                <div className="flex items-start gap-3 bg-orange-500 px-6 py-4 text-white">
                    <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
                    <div>
                        <p className="text-sm font-extrabold uppercase tracking-wide">
                            Unpaid — Proceed to Payment Counter
                        </p>
                        <p className="mt-0.5 text-xs text-white/95">
                            Payment is required before entry. Please settle your fee at the payment counter first.
                        </p>
                    </div>
                </div>
            )}

            {/* Horizontal Ticket Body: Opaque Staff-Only QR on Left, Ticket Info on Right (NO PASSCODE) */}
            <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Left Side — Encrypted QR Stub (No Passcode Shown) */}
                {qrValue && (
                    <div className="flex flex-col items-center justify-center gap-4 p-6 text-center md:col-span-5 md:border-r md:border-dashed md:border-border/80">
                        <div className="rounded-2xl bg-white p-4 shadow-sm">
                            <QRCodeSVG
                                value={qrValue}
                                size={compact ? 168 : 204}
                                level="H"
                                marginSize={1}
                                imageSettings={{
                                    src: '/images/app-logo.svg',
                                    height: compact ? 32 : 40,
                                    width: compact ? 32 : 40,
                                    excavate: true,
                                }}
                            />
                            {qrCanvasRef && (
                                <QRCodeCanvas
                                    value={qrValue}
                                    size={520}
                                    level="H"
                                    marginSize={2}
                                    imageSettings={{
                                        src: '/images/app-logo.svg',
                                        height: 96,
                                        width: 96,
                                        excavate: true,
                                    }}
                                    className="pointer-events-none fixed -left-[9999px] top-0 opacity-0"
                                    ref={qrCanvasRef}
                                />
                            )}
                        </div>

                        <div className="inline-flex items-center gap-1.5 rounded-full bg-background/80 px-3 py-1 text-[11px] font-semibold text-foreground dark:bg-muted/60">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Powered by KairoScan
                        </div>

                        {leftActions && <div className="flex w-full flex-col gap-2">{leftActions}</div>}

                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                            Encrypted QR readable only by authorized KairoScan staff scanners.
                        </p>
                    </div>
                )}

                {/* Right Side — Ticket Information */}
                <div
                    className={`flex flex-col justify-between gap-5 p-6 ${
                        qrValue ? 'md:col-span-7' : 'md:col-span-12'
                    }`}
                >
                    <div className="space-y-5">
                        {/* Guest Info */}
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                                Pass Holder
                            </p>
                            <h3
                                className={`mt-1 font-extrabold tracking-tight text-foreground ${
                                    compact ? 'text-xl' : 'text-2xl'
                                }`}
                            >
                                {fullName}
                            </h3>
                            <div className="mt-2.5 space-y-1.5 text-sm text-muted-foreground">
                                <p className="flex items-center gap-2">
                                    <Phone className="h-4 w-4 shrink-0" />
                                    <span>{contactNumber || 'No phone number'}</span>
                                </p>
                                <p className="flex items-center gap-2 break-all">
                                    <Mail className="h-4 w-4 shrink-0" />
                                    <span>{email || 'No email address'}</span>
                                </p>
                            </div>
                        </div>

                        {/* Event Schedule & Location */}
                        <div className="space-y-2 rounded-2xl bg-background/70 p-4 text-sm dark:bg-muted/40">
                            <p className="flex items-center gap-2 text-foreground">
                                <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <span className="font-medium">{dateLabel}</span>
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

                        {/* Payment Cleared Pill (Paid Events when Paid) */}
                        {isPaidEvent && isPaid && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-500/10 p-4">
                                <div className="flex items-start gap-2.5">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">
                                            Payment Cleared
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            ₱{amountPaid ?? 0}
                                            {paymentType ? ` • ${paymentType}` : ''}
                                        </p>
                                        <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                                            Admission status only — not an official receipt.
                                        </p>
                                    </div>
                                </div>
                                <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-bold text-white">
                                    Paid
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Footer / Check-In Area */}
                    <div>
                        {rightFooter ?? (
                            <div className="flex items-start gap-2.5 rounded-2xl bg-background/70 p-4 text-xs text-muted-foreground dark:bg-muted/40">
                                {checkinMode === 'manual_only' ? (
                                    <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                                ) : (
                                    <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                                )}
                                <p>
                                    {checkinMode === 'manual_only' ? (
                                        <>
                                            <strong className="text-foreground">Manual Check-In:</strong>{' '}
                                            Present your name to event staff at the check-in desk.
                                        </>
                                    ) : (
                                        <>
                                            <strong className="text-foreground">At the entrance:</strong>{' '}
                                            Present this encrypted QR pass to event staff for instant check-in.
                                        </>
                                    )}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

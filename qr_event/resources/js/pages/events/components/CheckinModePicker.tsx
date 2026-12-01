import { ClipboardCheck, Info, KeyRound, QrCode } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export type CheckinMode = 'qr_ticket' | 'code_checkin' | 'manual_only';

export const CHECKIN_METHODS: Record<
    CheckinMode,
    {
        title: string;
        badge?: string;
        shortDescription: string;
        summary: string;
        steps: string[];
        bestFor: string;
    }
> = {
    qr_ticket: {
        title: 'Encrypted QR Pass',
        badge: 'Default',
        shortDescription: 'Staff scan each guest’s personal encrypted QR pass at the entrance.',
        summary:
            'Every registered or imported guest receives a personal digital pass with an encrypted QR code that can only be verified by the KairoScan Admin Scanner.',
        steps: [
            'Guests register or receive their pass link and download/screenshot their QR pass.',
            'At the venue, event staff open the KairoScan Admin Scanner and scan the guest’s QR pass.',
            'Staff immediately see the guest’s name, status, and one-tap Check-In controls.',
        ],
        bestFor:
            'Best for fast entrance lines, controlled check-in desks, and verifying payment before entry.',
    },
    code_checkin: {
        title: 'Event QR + Pass Code',
        shortDescription: 'Guests scan a displayed Event QR and type their pass code to check in.',
        summary:
            'Display a single Event Check-In QR code at the venue entrance. Guests scan it with their own phone and enter their unique pass code to confirm attendance.',
        steps: [
            'Display or print the Event Check-In QR code at the entrance or registration table.',
            'Guests scan the Event QR using KairoScan or their phone camera.',
            'Guests enter their pass code (e.g. A7K9-M2X4) and tap Confirm Check-In.',
        ],
        bestFor:
            'Best for self-service check-ins, large venues with minimal staff, or walk-in friendly events.',
    },
    manual_only: {
        title: 'Manual Check-In Only',
        shortDescription: 'No QR scanning or self-check-in — admins manually mark attendance in the passes list.',
        summary:
            'Disables both QR scanner check-in and guest self-check-in. Event staff manually locate each guest in the Event Passes table to confirm attendance.',
        steps: [
            'Guests still receive a digital pass with their details and pass code for reference.',
            'QR scanning and guest self-check-in are disabled for this event.',
            'At the desk, admins search by name or pass code in Event Passes and mark guests Checked In manually.',
        ],
        bestFor:
            'Best for small gatherings, VIP/invite-only sessions, or venues where staff prefer a manual roll call.',
    },
};

export function CheckinMethodInfoModal({
    mode,
    onClose,
}: {
    mode: CheckinMode | null;
    onClose: () => void;
}) {
    const activeInfo = mode ? CHECKIN_METHODS[mode] : null;

    return (
        <Dialog
            open={mode !== null}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="rounded-2xl border-0 bg-card shadow-xl sm:max-w-md">
                {activeInfo && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{activeInfo.title}</DialogTitle>
                            <DialogDescription>{activeInfo.summary}</DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-2 text-sm">
                            <div className="space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    How it works
                                </p>
                                <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-foreground">
                                    {activeInfo.steps.map((step, idx) => (
                                        <li key={idx}>{step}</li>
                                    ))}
                                </ol>
                            </div>

                            <div className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                                <strong className="text-foreground">Best for: </strong>
                                {activeInfo.bestFor}
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" onClick={onClose}>
                                Got it
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

export function CheckinModePicker({
    value,
    onChange,
}: {
    value: CheckinMode;
    onChange: (mode: CheckinMode) => void;
}) {
    const [infoModalMode, setInfoModalMode] = useState<CheckinMode | null>(null);

    return (
        <>
            <div className="flex flex-col gap-3">
                {(['qr_ticket', 'code_checkin', 'manual_only'] as CheckinMode[]).map((mode) => {
                    const method = CHECKIN_METHODS[mode];
                    const isSelected = value === mode;
                    const Icon =
                        mode === 'qr_ticket'
                            ? QrCode
                            : mode === 'code_checkin'
                              ? KeyRound
                              : ClipboardCheck;

                    return (
                        <div
                            key={mode}
                            role="radio"
                            aria-checked={isSelected}
                            tabIndex={0}
                            onClick={() => onChange(mode)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onChange(mode);
                                }
                            }}
                            className={`relative flex cursor-pointer flex-col gap-2 rounded-2xl p-4 text-left transition ${
                                isSelected
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted/60 text-foreground hover:bg-muted'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span
                                        aria-hidden="true"
                                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                            isSelected
                                                ? 'border-primary-foreground'
                                                : 'border-muted-foreground/50'
                                        }`}
                                    >
                                        {isSelected && (
                                            <span className="h-2 w-2 rounded-full bg-primary-foreground" />
                                        )}
                                    </span>
                                    <span
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                            isSelected
                                                ? 'bg-primary-foreground/15 text-primary-foreground'
                                                : 'bg-background text-foreground'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <p
                                            className={`text-sm font-semibold ${
                                                isSelected ? 'text-primary-foreground' : 'text-foreground'
                                            }`}
                                        >
                                            {method.title}
                                        </p>
                                        {method.badge && (
                                            <span
                                                className={`text-[11px] font-medium ${
                                                    isSelected
                                                        ? 'text-primary-foreground/75'
                                                        : 'text-muted-foreground'
                                                }`}
                                            >
                                                {method.badge}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setInfoModalMode(mode);
                                        }}
                                        aria-label={`Learn more about ${method.title}`}
                                        title={`How ${method.title} works`}
                                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition ${
                                            isSelected
                                                ? 'text-primary-foreground/80 hover:bg-primary-foreground/15 hover:text-primary-foreground'
                                                : 'text-muted-foreground hover:bg-background hover:text-foreground'
                                        }`}
                                    >
                                        <Info className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>

                            <p
                                className={`text-xs leading-relaxed ${
                                    isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'
                                }`}
                            >
                                {method.shortDescription}
                            </p>
                        </div>
                    );
                })}
            </div>

            <CheckinMethodInfoModal
                mode={infoModalMode}
                onClose={() => setInfoModalMode(null)}
            />
        </>
    );
}

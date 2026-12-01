import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Attendee } from '../types';

interface UpdateAttendanceModalProps {
    open: boolean;
    attendee: Attendee | null;
    isPaidEvent?: boolean;
    canOverrideUnpaid?: boolean;
    newAttendanceStatus: boolean;
    savingAttendance: boolean;
    onClose: () => void;
    onAttendanceStatusChange: (status: boolean) => void;
    onSave: () => void;
}

export default function UpdateAttendanceModal({
    open,
    attendee,
    isPaidEvent = false,
    canOverrideUnpaid = false,
    newAttendanceStatus,
    savingAttendance,
    onClose,
    onAttendanceStatusChange,
    onSave,
}: UpdateAttendanceModalProps) {
    const showUnpaidWarning = Boolean(
        isPaidEvent && attendee && newAttendanceStatus && !attendee.is_paid,
    );
    const isBlockedByPayment = showUnpaidWarning && !canOverrideUnpaid;

    return (
        <Dialog
            open={open && Boolean(attendee)}
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
        >
            <DialogContent className="sm:max-w-md">
                {attendee && (
                    <>
                        <DialogHeader>
                            <DialogTitle>Update Attendance</DialogTitle>
                            <DialogDescription>
                                {attendee.first_name} {attendee.last_name}{' '}
                                <span className="font-mono text-xs text-primary">
                                    ({attendee.ticket_code})
                                </span>
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-2">
                            <div className="grid gap-2">
                                <Label htmlFor="attendance_status_select">Attendance Status</Label>
                                <select
                                    id="attendance_status_select"
                                    value={newAttendanceStatus ? 'attended' : 'pending'}
                                    onChange={(e) =>
                                        onAttendanceStatusChange(e.target.value === 'attended')
                                    }
                                    className="flex h-10 w-full rounded-lg border-0 bg-muted/60 px-3.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <option value="pending">Not Checked In</option>
                                    <option value="attended">Checked In</option>
                                </select>
                            </div>

                            {showUnpaidWarning && (
                                <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/15 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                                    <div>
                                        <p className="font-semibold">
                                            {canOverrideUnpaid
                                                ? 'Warning: Guest has not paid yet'
                                                : 'Payment required before check-in'}
                                        </p>
                                        <p className="mt-0.5 opacity-90">
                                            {canOverrideUnpaid
                                                ? 'This guest is currently marked as unpaid. As a Super Admin or Admin, you may still confirm check-in if approved.'
                                                : 'This guest is currently marked as unpaid. Only a Super Admin or Admin can confirm check-in for unpaid guests.'}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="secondary" onClick={onClose}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={onSave}
                                disabled={savingAttendance || isBlockedByPayment}
                            >
                                {savingAttendance ? 'Saving...' : 'Confirm & Save'}
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Attendee } from '../types';

type UpdatePaymentModalProps = {
    open: boolean;
    attendee: Attendee | null;
    paymentIsPaid: boolean;
    paymentAmount: string;
    paymentType: string;
    paymentRemarks: string;
    dueAmount?: number;
    onClose: () => void;
    onTogglePaid: () => void;
    onPaymentAmountChange: (value: string) => void;
    onPaymentTypeChange: (value: string) => void;
    onPaymentRemarksChange: (value: string) => void;
    onSave: () => void;
};

export default function UpdatePaymentModal({
    open,
    attendee,
    paymentIsPaid,
    paymentAmount,
    paymentType,
    paymentRemarks,
    dueAmount,
    onClose,
    onTogglePaid,
    onPaymentAmountChange,
    onPaymentTypeChange,
    onPaymentRemarksChange,
    onSave,
}: UpdatePaymentModalProps) {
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
                            <DialogTitle>Update Payment</DialogTitle>
                            <DialogDescription>
                                {attendee.first_name} {attendee.last_name}{' '}
                                <span className="font-mono text-xs text-primary">({attendee.ticket_code})</span>
                            </DialogDescription>
                        </DialogHeader>

                        {dueAmount !== undefined && (
                            <div className="rounded-xl bg-muted/60 p-3">
                                <p className="text-sm font-semibold text-foreground">
                                    Due Amount: <span className="font-bold">₱{dueAmount}</span>
                                </p>
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="grid gap-2">
                                <Label>Payment Status</Label>
                                <div className="inline-flex w-fit gap-1 rounded-full bg-muted p-1">
                                    <button
                                        type="button"
                                        onClick={onTogglePaid}
                                        className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                                            !paymentIsPaid
                                                ? 'bg-primary text-primary-foreground'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Unpaid
                                    </button>
                                    <button
                                        type="button"
                                        onClick={onTogglePaid}
                                        className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                                            paymentIsPaid
                                                ? 'bg-primary text-primary-foreground'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Paid
                                    </button>
                                </div>
                            </div>

                            {paymentIsPaid && (
                                <>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="payment_amount">Amount (PHP)</Label>
                                        <Input
                                            id="payment_amount"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={paymentAmount}
                                            onChange={(e) => onPaymentAmountChange(e.target.value)}
                                            placeholder="0.00"
                                        />
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="payment_type">Payment Type</Label>
                                        <select
                                            id="payment_type"
                                            value={paymentType}
                                            onChange={(e) => onPaymentTypeChange(e.target.value)}
                                            className="flex h-10 w-full rounded-lg border-0 bg-muted/60 px-3.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <option value="">Select payment type</option>
                                            <option value="cash">Cash</option>
                                            <option value="gcash">GCash</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>

                                    <div className="grid gap-1.5">
                                        <Label htmlFor="payment_remarks">Remarks (Optional)</Label>
                                        <Input
                                            id="payment_remarks"
                                            type="text"
                                            value={paymentRemarks}
                                            onChange={(e) => onPaymentRemarksChange(e.target.value)}
                                            placeholder="Extra remarks"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="secondary" onClick={onClose}>
                                Cancel
                            </Button>
                            <Button type="button" onClick={onSave}>
                                Save
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

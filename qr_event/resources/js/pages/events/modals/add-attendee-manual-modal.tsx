import { useForm, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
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

type AddAttendeeManualModalProps = {
    open: boolean;
    event: {
        id: number;
        name: string;
        is_paid?: boolean;
    };
    redirectTo?: string;
    defaultWalkIn?: boolean;
    title?: string;
    onClose: () => void;
};

export default function AddAttendeeManualModal({
    open,
    event,
    redirectTo,
    defaultWalkIn = false,
    title = 'Add Guest',
    onClose,
}: AddAttendeeManualModalProps) {
    const { userCapabilities } = usePage<any>().props;
    const canManagePayments = userCapabilities?.canManagePayments ?? false;
    const showPaymentControls = Boolean(event.is_paid) && canManagePayments;

    const { data, setData, post, processing, errors, reset } = useForm({
        event_id: event.id,
        first_name: '',
        last_name: '',
        contact_number: '',
        email: '',
        is_walk_in: defaultWalkIn,
        is_paid: false,
        amount_paid: '',
        payment_type: '',
        payment_remarks: '',
        redirect_to: redirectTo ?? `/events/${event.id}/attendees`,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/attendees', {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`Added ${data.first_name} ${data.last_name} to ${event.name}`);
                reset();
                onClose();
            },
        });
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
        >
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{event.name}</DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="guest_first_name">First Name *</Label>
                            <Input
                                id="guest_first_name"
                                type="text"
                                value={data.first_name}
                                onChange={(e) => setData('first_name', e.target.value)}
                                placeholder="First name"
                                required
                            />
                            {errors.first_name && (
                                <p className="text-xs text-destructive">{errors.first_name}</p>
                            )}
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="guest_last_name">Last Name *</Label>
                            <Input
                                id="guest_last_name"
                                type="text"
                                value={data.last_name}
                                onChange={(e) => setData('last_name', e.target.value)}
                                placeholder="Last name"
                                required
                            />
                            {errors.last_name && (
                                <p className="text-xs text-destructive">{errors.last_name}</p>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="guest_contact">Contact Number (Optional)</Label>
                        <Input
                            id="guest_contact"
                            type="tel"
                            value={data.contact_number}
                            onChange={(e) => setData('contact_number', e.target.value)}
                            placeholder="e.g. 09171234567"
                        />
                        {errors.contact_number && (
                            <p className="text-xs text-destructive">{errors.contact_number}</p>
                        )}
                    </div>

                    <div className="grid gap-1.5">
                        <Label htmlFor="guest_email">Email (Optional)</Label>
                        <Input
                            id="guest_email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="guest@example.com"
                        />
                        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                    </div>

                    {/* Walk-in Question */}
                    <div className="grid gap-2">
                        <Label>Is this guest a walk-in?</Label>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { value: false, label: 'No, Pre-Registered' },
                                { value: true, label: 'Yes, Walk-In' },
                            ].map(({ value, label }) => {
                                const isSelected = data.is_walk_in === value;
                                return (
                                    <button
                                        key={label}
                                        type="button"
                                        onClick={() => setData('is_walk_in', value)}
                                        className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                                            isSelected
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-muted/60 text-foreground hover:bg-muted'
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
                                        <span>{label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {showPaymentControls && (
                        <div className="space-y-2.5 rounded-2xl bg-muted/50 p-3.5">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                                <input
                                    type="checkbox"
                                    checked={data.is_paid}
                                    onChange={(e) => setData('is_paid', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                Mark as Paid
                            </label>
                            {data.is_paid && (
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={data.amount_paid}
                                        onChange={(e) => setData('amount_paid', e.target.value)}
                                        placeholder="Amount (PHP)"
                                        className="h-9 bg-background"
                                    />
                                    <select
                                        value={data.payment_type}
                                        onChange={(e) => setData('payment_type', e.target.value)}
                                        className="flex h-9 w-full rounded-lg border-0 bg-background px-3 text-sm text-foreground"
                                    >
                                        <option value="">Method</option>
                                        <option value="cash">Cash</option>
                                        <option value="gcash">GCash</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="pt-2">
                        <Button type="button" variant="secondary" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Adding...' : 'Add Guest'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

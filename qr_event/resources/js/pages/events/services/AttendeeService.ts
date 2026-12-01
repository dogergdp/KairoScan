import { router } from '@inertiajs/react';
import { normalizeFamilyColor, validatePaymentAmount } from '../utils/attendee-utils';

interface AttendancePayload extends Record<string, any> {
    is_attended: boolean;
}

interface PaymentPayload extends Record<string, any> {
    is_paid: boolean;
    amount_paid: number | null;
    payment_type: string | null;
    payment_remarks: string | null;
}

export const AttendanceService = {
    updateAttendance: (
        eventId: number,
        attendeeId: number,
        payload: AttendancePayload,
        options: { onSuccess?: () => void; onError?: () => void } = {},
    ) => {
        return router.patch(
            `/events/${eventId}/attendees/${attendeeId}/attendance`,
            payload,
            {
                preserveScroll: true,
                onSuccess: () => {
                    options.onSuccess?.();
                    router.reload({ only: ['attendees', 'reportEvents'] });
                },
                onError: options.onError,
            },
        );
    },
};

export const PaymentService = {
    updatePayment: (
        attendeeId: number,
        payload: PaymentPayload,
        options: { onSuccess?: () => void } = {},
    ) => {
        return router.patch(
            `/admin/attendees/${attendeeId}/payment`,
            payload,
            {
                preserveScroll: true,
                onSuccess: () => {
                    options.onSuccess?.();
                    router.reload({ only: ['attendees', 'reportEvents'] });
                },
            },
        );
    },

    validateAmount: (amount: string) => validatePaymentAmount(amount),
};

export const FamilyColorService = {
    updateColor: (
        attendeeId: number,
        color: string,
        options: { onSuccess?: () => void } = {},
    ) => {
        return router.patch(
            `/admin/attendees/${attendeeId}/assigned-values`,
            { family_color: normalizeFamilyColor(color) },
            {
                preserveScroll: true,
                onSuccess: () => {
                    options.onSuccess?.();
                    router.reload({ only: ['attendees', 'reportEvents'] });
                },
            },
        );
    },
};

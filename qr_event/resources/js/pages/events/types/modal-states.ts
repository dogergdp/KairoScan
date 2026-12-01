export type PaymentState = {
    attendee: any | null;
    isPaid: boolean;
    amount: string;
    type: string;
    remarks: string;
};

export type AttendanceState = {
    attendee: any | null;
    status: boolean;
    isSaving: boolean;
};

export type ColorState = {
    attendee: any | null;
    color: string;
};

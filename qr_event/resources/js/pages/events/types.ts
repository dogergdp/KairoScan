export interface Attendee {
    id: number;
    ticket_code: string;
    ticket_expires_at?: string | null;
    is_expired?: boolean;
    first_name: string;
    last_name: string;
    contact_number: string;
    email?: string | null;
    is_attended: boolean;
    is_paid: boolean;
    is_walk_in: boolean;
    amount_paid: string | number | null;
    payment_type: string | null;
    payment_remarks: string | null;
    attended_time: string | null;
    assigned_values?: Record<string, any> | null;
}

export interface EventShowProps {
    event: {
        id: number;
        name: string;
        date: string;
        start_time: string | null;
        end_time: string | null;
        description: string | null;
        location: string;
        banner_image?: string | null;
        is_finished?: boolean;
        is_ongoing?: boolean;
        is_paid?: boolean;
        checkin_mode?: 'qr_ticket' | 'code_checkin' | 'manual_only';
        created_at: string;
        updated_at: string;
    };
    isAdmin: boolean;
    attendees?: {
        data: Attendee[];
        links: Array<{
            url: string | null;
            label: string;
            active: boolean;
        }>;
        total: number;
        from: number | null;
        to: number | null;
    };
    filters?: {
        status?: 'rsvp' | 'attendance' | 'walk-in';
        paid?: 'all' | 'yes' | 'no';
        walk_in?: 'all' | 'yes' | 'no';
        search?: string;
    };
    userCapabilities?: {
        canManageAttendees: boolean;
        canManagePayments: boolean;
        canMarkAttendance: boolean;
        canOverrideUnpaidCheckIn?: boolean;
        isSuperAdmin?: boolean;
    };
    reportEvents?: any[];
}

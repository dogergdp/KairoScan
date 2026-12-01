export interface DashboardProps {
    auth?: {
        user?: {
            id: number;
            first_name?: string;
            last_name?: string;
            email?: string;
            contact_number?: string;
        };
    };
    isAdmin?: boolean;
    userCapabilities?: {
        canManageAttendees: boolean;
        canManagePayments: boolean;
        canMarkAttendance: boolean;
        isSuperAdmin?: boolean;
    };
    events?: Array<{
        id: number;
        name: string;
        date: string;
        start_time: string | null;
        end_time: string | null;
        description: string | null;
        location: string;
        banner_image?: string | null;
        is_finished: boolean;
        is_ongoing: boolean;
        checkin_mode?: 'qr_ticket' | 'code_checkin';
    }>;
    stats?: {
        total_events: number;
        finished_events: number;
        total_attendees: number;
        total_attendances: number;
        checkin_rate: number;
    };
    reportEvents?: Array<{
        id: number;
        name: string;
        date: string;
        start_time?: string | null;
        location?: string;
        total_registered: number;
        total_attended: number;
        rsvp: Array<{
            id: number;
            ticket_code?: string;
            name: string;
            contact_number: string;
            is_attended: boolean;
            created_at?: string;
        }>;
        attendees: Array<{
            id: number;
            ticket_code?: string;
            name: string;
            contact_number: string;
            attended_time?: string | null;
            is_attended: boolean;
        }>;
    }>;
    activityLogs?: Array<{
        id: number;
        action: string;
        target_type: string | null;
        target_id: number | null;
        description: string | null;
        user: string;
        created_at: string;
    }>;
    [key: string]: unknown;
}

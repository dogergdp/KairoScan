import { Link } from '@inertiajs/react';
import { DataTableCell, DataTableRow } from '@/components/ui/data-table';
import type { Attendee } from '../types';
import { StatusBadge } from './StatusBadge';
import { formatDateTime12Hour } from '@/utils/dateUtils';
import { ADMIN_TABS } from '@/pages/events/constants/attendee-constants';

interface AttendeeTableRowProps {
    attendee: Attendee;
    activeAdminTab: string;
    isPaidEvent?: boolean;
    userCanMarkAttendance: boolean;
    userCanManagePayments: boolean;
    onOpenPaymentModal: (attendee: Attendee) => void;
    onOpenAttendanceModal: (attendee: Attendee) => void;
}

export function AttendeeTableRow({
    attendee,
    activeAdminTab,
    isPaidEvent = false,
    userCanMarkAttendance,
    userCanManagePayments,
    onOpenPaymentModal,
    onOpenAttendanceModal,
}: AttendeeTableRowProps) {
    const showPaymentColumns = isPaidEvent && activeAdminTab === ADMIN_TABS.RSVP;
    const showAttendanceTime = activeAdminTab === ADMIN_TABS.ATTENDANCE;

    return (
        <DataTableRow>
            <DataTableCell>
                <Link
                    href={`/ticket/${attendee.ticket_code}`}
                    className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary hover:underline"
                    title="Open digital event pass"
                >
                    {attendee.ticket_code}
                </Link>
            </DataTableCell>

            <DataTableCell className="font-medium text-foreground">
                {attendee.first_name} {attendee.last_name}
            </DataTableCell>

            <DataTableCell className="text-muted-foreground">{attendee.contact_number || '—'}</DataTableCell>
            <DataTableCell className="text-muted-foreground">{attendee.email || '—'}</DataTableCell>

            {showPaymentColumns && (
                <>
                    <DataTableCell className="text-muted-foreground">
                        {userCanManagePayments ? (
                            <StatusBadge
                                type="paid"
                                value={attendee.is_paid}
                                onClick={() => onOpenPaymentModal(attendee)}
                            />
                        ) : (
                            <StatusBadge type="paid" value={attendee.is_paid} />
                        )}
                    </DataTableCell>
                    <DataTableCell className="text-muted-foreground">
                        {userCanManagePayments ? (
                            <button
                                type="button"
                                onClick={() => onOpenPaymentModal(attendee)}
                                className="text-primary hover:underline"
                            >
                                ₱{attendee.amount_paid ?? '0'}
                            </button>
                        ) : (
                            <span>₱{attendee.amount_paid ?? '0'}</span>
                        )}
                    </DataTableCell>
                </>
            )}

            <DataTableCell className="text-muted-foreground">
                <StatusBadge
                    type="attendance"
                    value={attendee.is_attended}
                    onClick={() => onOpenAttendanceModal(attendee)}
                    disabled={!userCanMarkAttendance}
                >
                    {showAttendanceTime
                        ? attendee.attended_time
                            ? formatDateTime12Hour(attendee.attended_time)
                            : 'Pending'
                        : attendee.is_attended
                          ? 'Checked In'
                          : 'Pending'}
                </StatusBadge>
            </DataTableCell>
        </DataTableRow>
    );
}

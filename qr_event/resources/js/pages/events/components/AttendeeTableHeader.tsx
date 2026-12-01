import { DataTableHead, DataTableHeader } from '@/components/ui/data-table';
import { ADMIN_TABS } from '@/pages/events/constants/attendee-constants';

interface TableHeaderProps {
    activeAdminTab: string;
    isPaidEvent?: boolean;
}

export function AttendeeTableHeader({
    activeAdminTab,
    isPaidEvent = false,
}: TableHeaderProps) {
    const columns = ['Pass Code', 'Name', 'Contact Number', 'Email'];
    const showPayment = isPaidEvent && activeAdminTab === ADMIN_TABS.RSVP;

    if (showPayment) {
        columns.push('Paid', 'Amount Paid');
    }

    columns.push(activeAdminTab === ADMIN_TABS.ATTENDANCE ? 'Attended Time' : 'Status');

    return (
        <DataTableHeader>
            <tr>
                {columns.map((column) => (
                    <DataTableHead key={column}>{column}</DataTableHead>
                ))}
            </tr>
        </DataTableHeader>
    );
}

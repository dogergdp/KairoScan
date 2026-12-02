import { Head, Link, router, usePage } from '@inertiajs/react';
import { ScanLine, Trash2 } from 'lucide-react';
import { AttendanceCounter } from '@/components/attendance-counter';
import { useCounterStyle } from '@/hooks/useCounterStyle';
import {
    DataTable,
    DataTableBody,
    DataTableCell,
    DataTableContainer,
    DataTableEmpty,
    DataTableHead,
    DataTableHeader,
    DataTableRow,
} from '@/components/ui/data-table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { formatDateTime12Hour } from '@/utils/dateUtils';

interface TicketRow {
    id: number;
    ticket_code: string;
    first_name: string;
    last_name: string;
    contact_number: string;
    email: string | null;
    is_attended: boolean;
    is_paid: boolean;
    amount_paid: string | number | null;
    attended_time: string | null;
    event: {
        id: number;
        name: string;
        date: string;
    } | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Event Tickets', href: '/admin/attendees' },
];

export default function AdminAttendees() {
    const { attendees, events = [], filters, userCapabilities } = usePage<any>().props;
    const { style: counterStyle } = useCounterStyle();
    const rows: TicketRow[] = attendees?.data ?? [];

    const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        router.get(
            '/admin/attendees',
            {
                search: String(form.get('search') || ''),
                event_id: String(form.get('event_id') || ''),
            },
            { preserveScroll: true },
        );
    };

    const handleDelete = (row: TicketRow) => {
        if (!window.confirm(`Delete ticket ${row.ticket_code} (${row.first_name} ${row.last_name})?`)) {
            return;
        }
        router.delete(`/admin/attendees/${row.id}`, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event Tickets" />

            <div className="flex flex-1 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">Event Passes</h1>
                        <p className="text-sm text-muted-foreground">
                            Browse issued passes per event. Each pass is scoped exclusively to its event.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Passes
                            </span>
                            <AttendanceCounter
                                value={Number(attendees?.total ?? rows.length)}
                                style={counterStyle}
                                minDigits={4}
                                size="sm"
                                ariaLabel={`${attendees?.total ?? rows.length} total event passes`}
                            />
                        </div>
                        <Link
                            href="/admin/scanner"
                            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
                        >
                            <ScanLine className="h-4 w-4" />
                            Open QR Scanner
                        </Link>
                    </div>
                </div>

                <form onSubmit={handleSearch} className="flex flex-wrap gap-2 rounded-2xl bg-muted/40 p-4 dark:bg-card">
                    <select
                        name="event_id"
                        defaultValue={filters?.event_id ?? ''}
                        className="h-10 rounded-full border-0 bg-background px-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                    >
                        <option value="">All events</option>
                        {events.map((ev: any) => (
                            <option key={ev.id} value={ev.id}>
                                {ev.name} ({ev.date || 'To be announced'})
                            </option>
                        ))}
                    </select>
                    <input
                        type="text"
                        name="search"
                        defaultValue={filters?.search ?? ''}
                        placeholder="Search by pass code, name, contact number, or email"
                        className="h-10 min-w-[200px] flex-1 rounded-full border-0 bg-background px-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-muted/60"
                    />
                    <button
                        type="submit"
                        className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                    >
                        Filter
                    </button>
                </form>

                <DataTableContainer>
                    <DataTable>
                        <DataTableHeader>
                            <tr>
                                <DataTableHead>Pass Code</DataTableHead>
                                <DataTableHead>Name</DataTableHead>
                                <DataTableHead>Event</DataTableHead>
                                <DataTableHead>Contact Number</DataTableHead>
                                <DataTableHead>Email</DataTableHead>
                                <DataTableHead>Payment</DataTableHead>
                                <DataTableHead>Status</DataTableHead>
                                {userCapabilities?.canManagePayments && (
                                    <DataTableHead className="text-right">Actions</DataTableHead>
                                )}
                            </tr>
                        </DataTableHeader>
                        <DataTableBody>
                            {rows.map((row) => (
                                <DataTableRow key={row.id}>
                                    <DataTableCell>
                                        <Link
                                            href={`/ticket/${row.ticket_code}`}
                                            className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary hover:underline"
                                        >
                                            {row.ticket_code}
                                        </Link>
                                    </DataTableCell>
                                    <DataTableCell className="font-medium text-foreground">
                                        {row.first_name} {row.last_name}
                                    </DataTableCell>
                                    <DataTableCell className="text-muted-foreground">
                                        {row.event ? (
                                            <Link href={`/events/${row.event.id}/attendees`} className="text-foreground hover:underline">
                                                {row.event.name}
                                            </Link>
                                        ) : (
                                            '—'
                                        )}
                                    </DataTableCell>
                                    <DataTableCell className="text-muted-foreground">{row.contact_number || '—'}</DataTableCell>
                                    <DataTableCell className="text-muted-foreground">{row.email || '—'}</DataTableCell>
                                    <DataTableCell>
                                        <span
                                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                row.is_paid
                                                    ? 'bg-green-500/15 text-green-700 dark:text-green-300'
                                                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                                            }`}
                                        >
                                            {row.is_paid ? `Paid (₱${row.amount_paid ?? 0})` : 'Unpaid'}
                                        </span>
                                    </DataTableCell>
                                    <DataTableCell className="text-xs">
                                        {row.is_attended ? (
                                            <span className="font-semibold text-green-600">
                                                Checked In {row.attended_time ? `• ${formatDateTime12Hour(row.attended_time)}` : ''}
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">Pending</span>
                                        )}
                                    </DataTableCell>
                                    {userCapabilities?.canManagePayments && (
                                        <DataTableCell className="text-right">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(row)}
                                                className="inline-flex items-center gap-1 rounded-full p-1.5 text-destructive transition hover:bg-destructive/10"
                                                title="Delete pass"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </DataTableCell>
                                    )}
                                </DataTableRow>
                            ))}
                        </DataTableBody>
                    </DataTable>

                    {rows.length === 0 && (
                        <DataTableEmpty>No event passes found.</DataTableEmpty>
                    )}
                </DataTableContainer>
            </div>
        </AppLayout>
    );
}

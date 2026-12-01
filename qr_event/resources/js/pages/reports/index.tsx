import { Head, Link, usePage } from '@inertiajs/react';
import { BarChart3, Download } from 'lucide-react';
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

interface EventReport {
    id: number;
    name: string;
    date: string;
    start_time: string | null;
    location: string;
    checkin_mode: 'qr_ticket' | 'code_checkin' | 'manual_only';
    is_paid?: boolean;
    owner_name?: string | null;
    total_registered: number;
    total_attended: number;
    total_paid: number;
}

interface ReportStats {
    total_events: number;
    finished_events: number;
    total_attendees: number;
    total_attendances: number;
    checkin_rate: number;
}

interface ReportPageProps {
    stats: ReportStats;
    events: EventReport[];
    userCapabilities?: {
        isSuperAdmin?: boolean;
    };
}

export default function ReportsPage() {
    const { stats, events, userCapabilities } = usePage<any>().props as ReportPageProps;
    const isSuperAdmin = Boolean(userCapabilities?.isSuperAdmin);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Reports', href: '/admin/reports' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Reports" />
            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto rounded-xl p-4">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">Event Reports &amp; Analytics</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Event-scoped ticket and attendance summaries (no cross-event user tracking).
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl bg-muted/40 dark:bg-card p-4">
                        <p className="text-sm font-medium text-muted-foreground">Total Events</p>
                        <p className="mt-2 text-3xl font-bold text-foreground">{stats.total_events}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{stats.finished_events} finished</p>
                    </div>

                    <div className="rounded-2xl bg-muted/40 dark:bg-card p-4">
                        <p className="text-sm font-medium text-muted-foreground">Total Tickets Issued</p>
                        <p className="mt-2 text-3xl font-bold text-foreground">{stats.total_attendees}</p>
                    </div>

                    <div className="rounded-2xl bg-muted/40 dark:bg-card p-4">
                        <p className="text-sm font-medium text-muted-foreground">Total Check-Ins</p>
                        <p className="mt-2 text-3xl font-bold text-foreground">{stats.total_attendances}</p>
                    </div>

                    <div className="rounded-2xl bg-muted/40 dark:bg-card p-4">
                        <p className="text-sm font-medium text-muted-foreground">Overall Check-In Rate</p>
                        <p className="mt-2 text-3xl font-bold text-foreground">{stats.checkin_rate}%</p>
                    </div>
                </div>

                <div className="rounded-2xl bg-muted/40 dark:bg-card p-6">
                    <h2 className="mb-4 text-lg font-semibold text-foreground flex items-center gap-2">
                        <Download className="h-5 w-5" />
                        Export Reports to CSV
                    </h2>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        <a
                            href="/admin/reports/export/events"
                            className="inline-flex items-center border border-sidebar-border/70 justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium hover:bg-muted transition-colors"
                            download
                        >
                            <Download className="h-4 w-4" />
                            Download Events CSV
                        </a>
                        <a
                            href="/admin/reports/export/attendance-details"
                            className="inline-flex items-center border border-sidebar-border/70 justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium hover:bg-muted transition-colors"
                            download
                        >
                            <Download className="h-4 w-4" />
                            Download Event Tickets CSV
                        </a>
                        <a
                            href="/admin/reports/export/logs"
                            className="inline-flex items-center border border-sidebar-border/70 justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium hover:bg-muted transition-colors"
                            download
                        >
                            <Download className="h-4 w-4" />
                            Download Activity Logs CSV
                        </a>
                    </div>
                </div>

                <div className="space-y-3">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                        <BarChart3 className="h-5 w-5" />
                        Event Performance
                    </h2>
                    <DataTableContainer>
                        <DataTable>
                            <DataTableHeader>
                                <tr>
                                    <DataTableHead>Event Name</DataTableHead>
                                    {isSuperAdmin && <DataTableHead>Admin</DataTableHead>}
                                    <DataTableHead>Date</DataTableHead>
                                    <DataTableHead>Location</DataTableHead>
                                    <DataTableHead>Check-In Mode</DataTableHead>
                                    <DataTableHead className="text-center">Passes</DataTableHead>
                                    <DataTableHead className="text-center">Paid</DataTableHead>
                                    <DataTableHead className="text-center">Checked In</DataTableHead>
                                </tr>
                            </DataTableHeader>
                            <DataTableBody>
                                {events?.map((event) => (
                                    <DataTableRow key={event.id}>
                                        <DataTableCell className="font-medium text-foreground">
                                            <Link href={`/events/${event.id}/attendees`} className="text-primary hover:underline">
                                                {event.name}
                                            </Link>
                                        </DataTableCell>
                                        {isSuperAdmin && (
                                            <DataTableCell className="text-muted-foreground">
                                                {event.owner_name || '—'}
                                            </DataTableCell>
                                        )}
                                        <DataTableCell className="text-muted-foreground">
                                            {event.date
                                                ? new Date(event.date).toLocaleDateString('en-US', {
                                                      year: 'numeric',
                                                      month: 'short',
                                                      day: 'numeric',
                                                  })
                                                : 'To be announced'}
                                        </DataTableCell>
                                        <DataTableCell className="text-muted-foreground">
                                            {event.location || 'To be announced'}
                                        </DataTableCell>
                                        <DataTableCell className="text-xs text-muted-foreground">
                                            {event.checkin_mode === 'code_checkin'
                                                ? 'Event QR + Code'
                                                : event.checkin_mode === 'manual_only'
                                                  ? 'Manual Check-In Only'
                                                  : 'QR Ticket Image'}
                                        </DataTableCell>
                                        <DataTableCell className="text-center text-foreground">
                                            {event.total_registered}
                                        </DataTableCell>
                                        <DataTableCell className="text-center text-foreground">
                                            {event.is_paid ? event.total_paid : <span className="text-muted-foreground">Free</span>}
                                        </DataTableCell>
                                        <DataTableCell className="text-center text-foreground">
                                            {event.total_attended}
                                        </DataTableCell>
                                    </DataTableRow>
                                ))}
                            </DataTableBody>
                        </DataTable>
                        {(!events || events.length === 0) && (
                            <DataTableEmpty>No events yet.</DataTableEmpty>
                        )}
                    </DataTableContainer>
                </div>
            </div>
        </AppLayout>
    );
}

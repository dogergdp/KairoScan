import { Link } from '@inertiajs/react';
import { Download, Info, Monitor, ScanLine, Upload } from 'lucide-react';
import EventPerformanceRow, { PerformanceEvent } from '@/pages/dashboard/partials/EventPerformanceRow';

interface ActionHeaderProps {
    eventId: number;
    eventName: string;
    attendeesUrl: string;
    userCanManagePayments: boolean;
    reportEvents: PerformanceEvent[];
    onImportGuestsClick: () => void;
}

export function ActionHeader({
    eventId,
    eventName,
    userCanManagePayments,
    reportEvents,
    onImportGuestsClick,
}: ActionHeaderProps) {
    return (
        <div className="mb-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-foreground">{eventName}</h2>
                    <p className="text-xs text-muted-foreground">Event Passes &amp; Attendance</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href={`/events/${eventId}/live-counter`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted dark:bg-muted/60 dark:hover:bg-muted"
                        title="Open full-screen TV counter display"
                    >
                        <Monitor className="h-3.5 w-3.5" />
                        TV Counter
                    </Link>

                    <Link
                        href={`/events/${eventId}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted dark:bg-muted/60 dark:hover:bg-muted"
                    >
                        <Info className="h-3.5 w-3.5" />
                        Event Details
                    </Link>

                    {userCanManagePayments && (
                        <>
                            <a
                                href={`/events/${eventId}/attendees/export-importable`}
                                download
                                className="inline-flex items-center gap-1.5 rounded-full bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted dark:bg-muted/60 dark:hover:bg-muted"
                                title="Export guest list CSV ready to import into another event"
                            >
                                <Download className="h-3.5 w-3.5" />
                                Export Guest List
                            </a>
                            <button
                                type="button"
                                onClick={onImportGuestsClick}
                                className="inline-flex items-center gap-1.5 rounded-full bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted dark:bg-muted/60 dark:hover:bg-muted"
                            >
                                <Upload className="h-3.5 w-3.5" />
                                Import Guests
                            </button>
                        </>
                    )}

                    <Link
                        href={`/admin/scanner?event_id=${eventId}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                    >
                        <ScanLine className="h-3.5 w-3.5" />
                        Open Scanner
                    </Link>
                </div>
            </div>

            {reportEvents.length > 0 && (
                <EventPerformanceRow reportEvents={reportEvents} currentEventId={eventId} />
            )}
        </div>
    );
}

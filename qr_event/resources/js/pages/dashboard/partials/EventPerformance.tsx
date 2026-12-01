import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { BarChart3, Users2 } from 'lucide-react';

type PerformancePerson = {
    id: number;
    ticket_code?: string;
    name: string;
    contact_number: string;
    is_attended: boolean;
    attended_time?: string;
    created_at?: string;
};

type PerformanceEvent = {
    id: number;
    name: string;
    date: string;
    total_registered: number;
    total_attended: number;
    rsvp: PerformancePerson[];
    attendees: PerformancePerson[];
};

type EventPerformanceProps = {
    reportEvents: PerformanceEvent[];
};

export default function EventPerformance({ reportEvents }: EventPerformanceProps) {
    const performanceEvents = reportEvents ?? [];
    const latestEventId: number | 'all' =
        performanceEvents.length > 0
            ? performanceEvents.slice().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0].id
            : 'all';

    const [selectedPerformanceId, setSelectedPerformanceId] = useState<number | 'all'>(latestEventId);
    const [activePerformanceTab, setActivePerformanceTab] = useState<'rsvp' | 'attendees'>('rsvp');

    const selectedPerformanceEvent = performanceEvents.find((e) => e.id === selectedPerformanceId);

    const sortedRSVP = selectedPerformanceEvent?.rsvp
        ? [...selectedPerformanceEvent.rsvp].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
        : [];
    const sortedAttendees = selectedPerformanceEvent?.attendees
        ? [...selectedPerformanceEvent.attendees].sort((a, b) => (b.attended_time || '').localeCompare(a.attended_time || ''))
        : [];

    const activeListData = activePerformanceTab === 'rsvp' ? sortedRSVP : sortedAttendees;

    const registeredCount = selectedPerformanceEvent?.total_registered ?? 0;
    const attendedCount = selectedPerformanceEvent?.total_attended ?? 0;
    const attendedPercent = Math.round((attendedCount / Math.max(registeredCount, 1)) * 100);

    return (
        <div className="mt-2 rounded-2xl bg-muted/40 p-4  dark:bg-card">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
                <BarChart3 className="h-5 w-5" />
                Event Performance
            </h2>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl bg-muted/40 p-6  dark:bg-card lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <label htmlFor="event-performance" className="text-xs font-medium text-muted-foreground">
                                Select event
                            </label>
                            <select
                                id="event-performance"
                                value={selectedPerformanceId ?? ''}
                                onChange={(e) =>
                                    setSelectedPerformanceId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                                }
                                className="h-9 rounded-md border border-input bg-white px-3 text-sm text-foreground dark:border-border dark:bg-muted"
                            >
                                <option value="all">All events</option>
                                {performanceEvents.map((event) => (
                                    <option key={event.id} value={event.id}>
                                        {event.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <span className="h-3 w-3 rounded-sm bg-orange-600" />
                            <span>Tickets Issued</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="h-3 w-3 rounded-sm bg-purple-600" />
                            <span>Checked In</span>
                        </div>
                    </div>

                    {selectedPerformanceId === 'all' ? (
                        <div className="mt-6 overflow-x-auto pb-2">
                            <div className="min-w-[640px] rounded-lg border border-gray-200 bg-background/40 p-4 dark:border-border">
                                <div className="flex h-72 items-end gap-3">
                                    {performanceEvents.map((event) => {
                                        const maxVal = Math.max(
                                            ...performanceEvents.map((i) => Math.max(i.total_registered, i.total_attended)),
                                            1,
                                        );
                                        const regHeight = Math.max((event.total_registered / maxVal) * 100, 2);
                                        const attHeight = Math.max((event.total_attended / maxVal) * 100, 2);
                                        return (
                                            <div key={event.id} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                                                <div className="flex h-56 w-full items-end justify-center gap-1.5">
                                                    <div className="flex w-12 flex-col items-center">
                                                        <span className="mb-1 text-[10px] font-semibold text-muted-foreground">
                                                            {event.total_registered}
                                                        </span>
                                                        <div className="relative h-44 w-full overflow-hidden rounded-t-md bg-muted/40">
                                                            <div
                                                                className="bar-animate absolute inset-x-0 bottom-0 rounded-t-md bg-orange-600"
                                                                style={{ height: `${regHeight}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="flex w-12 flex-col items-center">
                                                        <span className="mb-1 text-[10px] font-semibold text-muted-foreground">
                                                            {event.total_attended}
                                                        </span>
                                                        <div className="relative h-44 w-full overflow-hidden rounded-t-md bg-muted/40">
                                                            <div
                                                                className="bar-animate absolute inset-x-0 bottom-0 rounded-t-md bg-purple-600"
                                                                style={{ height: `${attHeight}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                                <Link
                                                    href={`/events/${event.id}`}
                                                    className="w-full truncate text-center text-xs font-medium text-primary hover:underline"
                                                    title={event.name}
                                                >
                                                    {event.name}
                                                </Link>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        selectedPerformanceEvent && (
                            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                                <div className="flex h-72 items-center justify-center">
                                    <div
                                        className="donut-animate relative flex h-64 w-64 items-center justify-center rounded-full shadow-lg"
                                        style={{
                                            background: `conic-gradient(#9333ea 0% var(--donut-percent), #ea580c var(--donut-percent) 100%)`,
                                            ['--donut-percent' as any]: `${attendedPercent}%`,
                                        }}
                                    >
                                        <div className="absolute inset-12 rounded-full bg-background" />
                                        <div className="relative text-center">
                                            <p className="text-xs text-muted-foreground">Checked In</p>
                                            <p className="text-3xl font-semibold text-foreground">{attendedPercent}%</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Event</p>
                                        <Link
                                            href={`/events/${selectedPerformanceEvent.id}`}
                                            className="text-sm font-semibold text-primary hover:underline"
                                        >
                                            {selectedPerformanceEvent.name}
                                        </Link>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="relative overflow-hidden rounded-lg border-2 border-orange-500/30 bg-orange-600 p-4 shadow-sm">
                                            <p className="text-sm font-medium text-white/80">Tickets</p>
                                            <p className="mt-2 text-5xl font-bold leading-none text-white">{registeredCount}</p>
                                        </div>

                                        <div className="relative overflow-hidden rounded-lg border-2 border-purple-500/30 bg-purple-600 p-4 shadow-sm">
                                            <p className="text-sm font-medium text-white/80">Checked In</p>
                                            <p className="mt-2 text-5xl font-bold leading-none text-white">{attendedCount}</p>
                                        </div>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {attendedCount} of {registeredCount} passes checked in.
                                    </p>
                                </div>
                            </div>
                        )
                    )}
                </div>

                {/* Event Tickets List */}
                <div className="rounded-2xl bg-muted/40 p-6  dark:bg-card lg:col-span-4">
                    <h3 className="mb-4 text-lg font-semibold text-foreground flex items-center gap-2">
                        <Users2 className="h-5 w-5" /> Event Tickets
                    </h3>
                    {selectedPerformanceId === 'all' || !selectedPerformanceEvent ? (
                        <p className="rounded-md border border-dashed border-sidebar-border/70 p-4 text-sm text-muted-foreground">
                            Select a specific event to view its issued passes.
                        </p>
                    ) : (
                        <>
                            <div className="mb-3">
                                <Link
                                    href={`/events/${selectedPerformanceEvent.id}/attendees`}
                                    className="text-sm font-semibold text-primary hover:underline"
                                >
                                    {selectedPerformanceEvent.name}
                                </Link>
                            </div>
                            <div className="border-b border-sidebar-border/70 pb-2">
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={() => setActivePerformanceTab('rsvp')}
                                        className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                            activePerformanceTab === 'rsvp'
                                                ? 'bg-muted text-foreground'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Pending ({Math.max(0, registeredCount - attendedCount)})
                                    </button>
                                    <button
                                        onClick={() => setActivePerformanceTab('attendees')}
                                        className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                            activePerformanceTab === 'attendees'
                                                ? 'bg-muted text-foreground'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        Checked In ({attendedCount})
                                    </button>
                                </div>
                            </div>
                            <div className="mt-3 h-80 overflow-y-auto">
                                {activeListData.length === 0 ? (
                                    <div className="flex h-full items-center justify-center rounded-xl bg-muted/40 p-4 text-center text-sm text-muted-foreground">
                                        No passes in this tab yet
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {activeListData.slice(0, 50).map((person) => (
                                            <div
                                                key={person.id}
                                                className="rounded-xl bg-muted/40 px-3 py-2"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-sm font-medium text-foreground">{person.name}</p>
                                                    {person.ticket_code && (
                                                        <Link
                                                            href={`/ticket/${person.ticket_code}`}
                                                            className="font-mono text-[10px] font-semibold text-primary hover:underline"
                                                        >
                                                            {person.ticket_code}
                                                        </Link>
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground">{person.contact_number}</p>
                                                {activePerformanceTab === 'attendees' &&
                                                    person.attended_time && (
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            Checked in: {person.attended_time}
                                                        </p>
                                                    )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

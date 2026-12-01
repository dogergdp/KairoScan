import { Head, Link, usePage } from '@inertiajs/react';
import { Calendar, Clock, MapPin, Plus } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { formatTime12Hour } from '@/utils/dateUtils';

type EventItem = {
    id: number;
    name: string;
    date: string | null;
    start_time: string | null;
    end_time: string | null;
    description: string | null;
    location: string | null;
    banner_image?: string | null;
    banner_url?: string;
    is_finished?: boolean;
    is_ongoing?: boolean;
    creator?: {
        id: number;
        first_name: string;
        last_name: string;
    } | null;
};

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
    {
        title: 'Events',
        href: '/events',
    },
];

const defaultBanner = '/images/default-event.svg';

function EventCard({ event, showOwner = false }: { event: EventItem; showOwner?: boolean }) {
    const timeLabel = event.start_time
        ? `${formatTime12Hour(event.start_time)}${event.end_time ? ` – ${formatTime12Hour(event.end_time)}` : ''}`
        : 'To be announced';
    const ownerName = event.creator
        ? `${event.creator.first_name ?? ''} ${event.creator.last_name ?? ''}`.trim()
        : null;

    return (
        <div className="group overflow-hidden rounded-3xl bg-muted/40 transition-all duration-300 hover:scale-[1.03] hover:bg-muted/60 hover:shadow-lg dark:bg-card dark:hover:bg-card/90">
            <Link href={`/events/${event.id}/attendees`} className="block">
                <div className="aspect-video overflow-hidden">
                    <img
                        src={event.banner_url || (event.banner_image ? `/storage/${event.banner_image}` : defaultBanner)}
                        alt={event.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                    />
                </div>
                <div className="space-y-2 p-4">
                    <h3 className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                        {event.name}
                    </h3>

                    <div className="space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5 truncate">
                            <Calendar className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{event.date || 'To be announced'}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{timeLabel}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{event.location || 'To be announced'}</span>
                        </p>
                    </div>
                    {showOwner && ownerName && (
                        <p className="truncate pt-1 text-[11px] font-medium text-muted-foreground">
                            Admin: <span className="text-foreground">{ownerName}</span>
                        </p>
                    )}
                </div>
            </Link>
        </div>
    );
}

export default function EventsIndex() {
    const { events, userCapabilities } = usePage().props as {
        events?: EventItem[];
        userCapabilities?: {
            canManageAttendees: boolean;
            canManagePayments: boolean;
            canMarkAttendance: boolean;
            canCreateEvents?: boolean;
            isSuperAdmin?: boolean;
        };
    };

    const eventList = events ?? [];
    const ongoingEvents = eventList.filter((event) => !!event.is_ongoing && !event.is_finished);
    const upcomingEvents = eventList.filter((event) => !event.is_finished && !event.is_ongoing);
    const finishedEvents = eventList.filter((event) => event.is_finished);
    const isSuperAdmin = Boolean(userCapabilities?.isSuperAdmin);
    const canCreateEvents = Boolean(userCapabilities?.canCreateEvents || isSuperAdmin);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events" />

            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto px-6 py-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">
                            Events
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Create and manage your events.
                        </p>
                    </div>
                    {canCreateEvents && (
                        <Link
                            href="/events/create"
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                        >
                            <Plus className="h-4 w-4" />
                            Create Event
                        </Link>
                    )}
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-foreground">Ongoing Events</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Events happening right now.
                    </p>

                    {ongoingEvents.length === 0 ? (
                        <div className="mt-4 rounded-3xl bg-muted/40 p-6 text-sm text-muted-foreground dark:bg-card">
                            No ongoing events at the moment.
                        </div>
                    ) : (
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {ongoingEvents.map((event) => (
                                <EventCard key={event.id} event={event} showOwner={isSuperAdmin} />
                            ))}
                        </div>
                    )}
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-foreground">Upcoming Events</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Events that are scheduled but not yet started.
                    </p>

                    {upcomingEvents.length === 0 ? (
                        <div className="mt-4 rounded-3xl bg-muted/40 p-6 text-sm text-muted-foreground dark:bg-card">
                            No upcoming events yet.
                        </div>
                    ) : (
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {upcomingEvents.map((event) => (
                                <EventCard key={event.id} event={event} showOwner={isSuperAdmin} />
                            ))}
                        </div>
                    )}
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-foreground">Finished Events</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Your event history.</p>

                    {finishedEvents.length === 0 ? (
                        <div className="mt-4 rounded-3xl bg-muted/40 p-6 text-sm text-muted-foreground dark:bg-card">
                            No finished events yet.
                        </div>
                    ) : (
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {finishedEvents.map((event) => (
                                <EventCard key={event.id} event={event} showOwner={isSuperAdmin} />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}

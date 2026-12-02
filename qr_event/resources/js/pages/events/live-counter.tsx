import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Maximize2,
    Minimize2,
    Moon,
    Plus,
    RotateCcw,
    Sun,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
    AttendanceCounter,
    CounterStyleSwitcher,
} from '@/components/attendance-counter';
import { BallBucketCanvas } from '@/components/ball-bucket-canvas';
import { IsometricRoomCanvas } from '@/components/isometric-room-canvas';
import { useAppearance } from '@/hooks/use-appearance';
import { useCounterStyle } from '@/hooks/useCounterStyle';

interface LiveCounterProps {
    event: {
        id: number;
        name: string;
        date: string | null;
        start_time: string | null;
        end_time: string | null;
        location: string | null;
        is_ongoing: boolean;
        is_finished: boolean;
    };
    stats: {
        total_registered: number;
        total_attended: number;
    };
    accessibleEvents?: Array<{
        id: number;
        name: string;
        is_ongoing: boolean;
        is_finished: boolean;
    }>;
}

export default function LiveCounterTv({
    event,
    stats,
    accessibleEvents = [],
}: LiveCounterProps) {
    const { style, setStyle } = useCounterStyle();
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [previewBonus, setPreviewBonus] = useState(0);
    const [testLaunchTrigger, setTestLaunchTrigger] = useState(0);

    // Reset local preview offset whenever real event changes
    useEffect(() => {
        setPreviewBonus(0);
    }, [event.id]);

    // Track browser fullscreen state
    useEffect(() => {
        const onFsChange = () => {
            setIsFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, []);

    // Live Socket.IO subscription scoped to this event
    useEffect(() => {
        const origin = window.location.origin;
        const defaultSocketUrl = origin.replace(/^http/, 'ws');
        const socketUrl = import.meta.env.VITE_SOCKET_IO_URL || defaultSocketUrl;

        const socket = io(socketUrl, {
            path: '/socket.io',
            transports: ['websocket', 'polling'],
        });

        let reloadTimer: ReturnType<typeof setTimeout> | null = null;

        const scheduleReload = (payload?: { eventId?: number | null; event_id?: number | null }) => {
            const incomingEventId = payload?.eventId ?? payload?.event_id;
            if (incomingEventId && Number(incomingEventId) !== Number(event.id)) {
                return;
            }

            if (reloadTimer !== null) {
                clearTimeout(reloadTimer);
            }

            reloadTimer = setTimeout(() => {
                reloadTimer = null;
                router.reload({ only: ['stats'] });
            }, 450);
        };

        socket.on('dashboard:update', scheduleReload);
        socket.on('attendance_confirmed', scheduleReload);

        return () => {
            if (reloadTimer !== null) {
                clearTimeout(reloadTimer);
            }
            socket.off('dashboard:update', scheduleReload);
            socket.off('attendance_confirmed', scheduleReload);
            socket.disconnect();
        };
    }, [event.id]);

    const toggleFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            // Browser blocked fullscreen
        }
    };

    const triggerTestCheckIn = () => {
        setPreviewBonus((prev) => prev + 1);
        setTestLaunchTrigger((prev) => prev + 1);
    };

    const displayedAttended = stats.total_attended + previewBonus;
    const displayedRegistered = Math.max(stats.total_registered, displayedAttended);
    const percent =
        displayedRegistered > 0
            ? Math.min(100, Math.round((displayedAttended / displayedRegistered) * 100))
            : 0;
    const isDark = resolvedAppearance === 'dark';

    return (
        <>
            <Head title={`Live Counter — ${event.name}`} />

            <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
                {/* Compact Top Controls Bar (Minimal for TVs) */}
                <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-2">
                        <Link
                            href={`/events/${event.id}/attendees`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/80"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back
                        </Link>

                        {accessibleEvents.length > 1 && (
                            <select
                                value={event.id}
                                onChange={(e) =>
                                    router.visit(`/events/${e.target.value}/live-counter`)
                                }
                                aria-label="Switch event"
                                className="h-8 rounded-full border-0 bg-muted px-3 text-xs font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                {accessibleEvents.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <CounterStyleSwitcher
                            style={style}
                            onChange={setStyle}
                            includeBucket
                            compact
                        />

                        <button
                            type="button"
                            onClick={triggerTestCheckIn}
                            className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted/80"
                            title="Preview a check-in animation without modifying database records"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Test +1
                        </button>

                        {previewBonus > 0 && (
                            <button
                                type="button"
                                onClick={() => setPreviewBonus(0)}
                                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                                title="Reset preview count to actual database count"
                            >
                                <RotateCcw className="h-3 w-3" />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                            aria-label="Toggle light or dark mode"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground transition hover:bg-muted/80"
                        >
                            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                        </button>

                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            aria-label="Toggle fullscreen"
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
                        >
                            {isFullscreen ? (
                                <>
                                    <Minimize2 className="h-3.5 w-3.5" />
                                    Exit TV
                                </>
                            ) : (
                                <>
                                    <Maximize2 className="h-3.5 w-3.5" />
                                    Fullscreen
                                </>
                            )}
                        </button>
                    </div>
                </header>

                {/* Event Title Header */}
                <div className="px-6 pt-2 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full bg-muted/60 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-foreground">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                        Live Attendance
                    </div>
                    <h1 className="mt-2 truncate text-2xl font-black tracking-tight text-foreground sm:text-4xl">
                        {event.name}
                    </h1>
                    {(event.location || event.date) && (
                        <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">
                            {[event.date, event.location].filter(Boolean).join(' • ')}
                        </p>
                    )}
                </div>

                {/* Main Fullscreen Counter Stage */}
                {style === 'bucket' || style === 'room' ? (
                    <main className="flex min-h-0 flex-1 flex-col items-center justify-between px-4 pb-6 pt-4">
                        <div className="flex flex-wrap items-center justify-center gap-4">
                            <AttendanceCounter
                                value={displayedAttended}
                                style="drum"
                                minDigits={4}
                                size="lg"
                                showLivePulse
                                ariaLabel={`${displayedAttended} checked in`}
                            />
                            <div className="text-left">
                                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                                    Checked In
                                </p>
                                <p className="text-sm font-bold tabular-nums text-foreground">
                                    of {displayedRegistered.toLocaleString()} passes ({percent}%)
                                </p>
                            </div>
                        </div>

                        <div className="min-h-0 w-full max-w-5xl flex-1">
                            {style === 'bucket' ? (
                                <BallBucketCanvas
                                    checkedInCount={stats.total_attended}
                                    totalRegistered={displayedRegistered}
                                    isDark={isDark}
                                    testLaunchTrigger={testLaunchTrigger}
                                />
                            ) : (
                                <IsometricRoomCanvas
                                    checkedInCount={stats.total_attended}
                                    totalRegistered={displayedRegistered}
                                    isDark={isDark}
                                    testEnterTrigger={testLaunchTrigger}
                                />
                            )}
                        </div>
                    </main>
                ) : (
                    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-10 px-6 pb-10">
                        <div className="flex flex-col items-center gap-6">
                            <AttendanceCounter
                                value={displayedAttended}
                                style={style}
                                minDigits={4}
                                size="tv"
                                showLivePulse
                                ariaLabel={`${displayedAttended} checked in`}
                            />
                            <p className="text-base font-semibold tracking-wide text-muted-foreground sm:text-xl">
                                <span className="font-extrabold text-foreground tabular-nums">
                                    {displayedAttended.toLocaleString()}
                                </span>{' '}
                                of{' '}
                                <span className="font-bold text-foreground tabular-nums">
                                    {displayedRegistered.toLocaleString()}
                                </span>{' '}
                                guests checked in ({percent}%)
                            </p>
                        </div>

                        <div className="w-full max-w-2xl space-y-2">
                            <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                    className="h-full rounded-full bg-foreground transition-[width] duration-500"
                                    style={{ width: `${percent}%` }}
                                />
                            </div>
                            <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                                <span>0%</span>
                                <span>50%</span>
                                <span>100%</span>
                            </div>
                        </div>
                    </main>
                )}
            </div>
        </>
    );
}

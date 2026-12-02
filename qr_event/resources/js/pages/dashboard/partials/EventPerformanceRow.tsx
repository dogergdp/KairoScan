import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import { io } from 'socket.io-client';
import { AttendanceCounter } from '@/components/attendance-counter';
import { useCounterStyle } from '@/hooks/useCounterStyle';

export type PerformanceEvent = {
  id: number;
  name: string;
  date: string;
  total_registered: number;
  total_attended: number;
};

type EventPerformanceRowProps = {
  reportEvents: PerformanceEvent[];
  currentEventId?: number;
};

export default function EventPerformanceRow({ reportEvents, currentEventId }: EventPerformanceRowProps) {
  const { style: counterStyle } = useCounterStyle();
  const sortedEvents = useMemo(
    () => [...reportEvents].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [reportEvents],
  );

  const selectedEvent = useMemo(() => {
    if (sortedEvents.length === 0) {
      return null;
    }
    if (currentEventId) {
      return sortedEvents.find((event) => event.id === currentEventId) ?? sortedEvents[0];
    }
    return sortedEvents[0];
  }, [sortedEvents, currentEventId]);

  const [stats, setStats] = useState({
    registered: selectedEvent?.total_registered ?? 0,
    attended: selectedEvent?.total_attended ?? 0,
  });

  // Update stats when selectedEvent changes from props
  useEffect(() => {
    setStats({
      registered: selectedEvent?.total_registered ?? 0,
      attended: selectedEvent?.total_attended ?? 0,
    });
  }, [selectedEvent]);

  // Socket listener for real-time updates
  useEffect(() => {
    const origin = window.location.origin;
    const defaultSocketUrl = origin.replace(/^http/, 'ws');
    const socketUrl = import.meta.env.VITE_SOCKET_IO_URL || defaultSocketUrl;

    const socket = io(socketUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });

    let reloadTimer: ReturnType<typeof setTimeout> | null = null;

    const handleAttendanceUpdate = (payload?: { eventId?: number | null; event_id?: number | null }) => {
      const incomingEventId = payload?.eventId ?? payload?.event_id;
      if (currentEventId && incomingEventId && Number(incomingEventId) !== Number(currentEventId)) {
        return;
      }

      if (reloadTimer !== null) {
        clearTimeout(reloadTimer);
      }

      reloadTimer = setTimeout(() => {
        reloadTimer = null;
        router.reload({
          only: ['reportEvents'],
        });
      }, 1000);
    };

    socket.on('dashboard:update', handleAttendanceUpdate);
    socket.on('attendance_confirmed', handleAttendanceUpdate);

    return () => {
      if (reloadTimer !== null) {
        clearTimeout(reloadTimer);
      }
      socket.off('dashboard:update', handleAttendanceUpdate);
      socket.off('attendance_confirmed', handleAttendanceUpdate);
      socket.disconnect();
    };
  }, [currentEventId]);

  const checkinPercent = stats.registered > 0 ? Math.round((stats.attended / stats.registered) * 100) : 0;

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-muted/40 p-4 dark:bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Live Attendance</p>
          <p className="text-lg font-bold text-foreground">{selectedEvent ? selectedEvent.name : 'No events yet'}</p>
        </div>

        {selectedEvent && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col items-start gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Checked In
              </span>
              <AttendanceCounter
                value={stats.attended}
                style={counterStyle}
                minDigits={4}
                size="sm"
                showLivePulse
                ariaLabel={`${stats.attended} checked in`}
              />
            </div>

            <span className="pt-4 text-sm font-semibold text-muted-foreground">/</span>

            <div className="flex flex-col items-start gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Passes
              </span>
              <AttendanceCounter
                value={stats.registered}
                style={counterStyle}
                minDigits={4}
                size="sm"
                ariaLabel={`${stats.registered} registered passes`}
              />
            </div>

            <span className="mt-4 rounded-full bg-background px-3 py-1 text-xs font-bold tabular-nums text-foreground dark:bg-muted/60">
              {checkinPercent}%
            </span>
          </div>
        )}
      </div>

      {selectedEvent && (
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted dark:bg-[#242726]">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-foreground transition-[width] duration-300"
            style={{ width: `${checkinPercent}%` }}
          />
        </div>
      )}
    </div>
  );
}

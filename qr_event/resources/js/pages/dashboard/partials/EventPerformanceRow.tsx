import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import { io } from 'socket.io-client';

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
  const ratioText = stats.registered > 0
    ? `${stats.attended}/${stats.registered} (${checkinPercent}%)`
    : `${stats.attended}/${stats.registered} (0%)`;

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-4  dark:bg-card">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Event Performance</p>
        <p className="text-lg font-bold text-foreground">{selectedEvent ? selectedEvent.name : 'No events yet'}</p>
      </div>

      {selectedEvent && (
        <>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded bg-purple-600" />
              Check-ins
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded bg-orange-600" />
              Registered
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{ratioText}</p>
          <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-orange-100 dark:bg-[#242726]">
            <div className="absolute inset-0 bg-orange-600" />
            <div
              className="absolute inset-y-0 left-0 bg-purple-600 transition-[width] duration-300"
              style={{ width: `${checkinPercent}%` }}
            />
          </div>
        </>
      )}
    </div>
  );
}

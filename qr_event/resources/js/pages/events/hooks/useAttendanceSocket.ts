import { useEffect } from 'react';
import { router } from '@inertiajs/react';
import { io } from 'socket.io-client';

export const useAttendanceSocket = (eventId: number) => {
    useEffect(() => {
        // Prefer env override, otherwise default to current origin (ws/wss).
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
            if (incomingEventId && Number(incomingEventId) !== Number(eventId)) {
                return;
            }

            if (reloadTimer !== null) {
                clearTimeout(reloadTimer);
            }

            reloadTimer = setTimeout(() => {
                reloadTimer = null;
                router.reload({
                    only: ['attendees', 'reportEvents'],
                });
            }, 1000);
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
    }, [eventId]);
};

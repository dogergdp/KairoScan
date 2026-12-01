import http from 'node:http';
import { Server } from 'socket.io';

const port = Number(process.env.SOCKET_IO_PORT || 6002);
const host = process.env.SOCKET_IO_HOST || '0.0.0.0';
const secret = process.env.SOCKET_IO_SERVER_SECRET || '';
const allowedOrigin = process.env.SOCKET_IO_CORS_ORIGIN || '*';

const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
    }

    if (req.method === 'POST' && req.url === '/internal/dashboard-update') {
        const incomingSecret = req.headers['x-live-secret'];

        if (secret && incomingSecret !== secret) {
            console.warn('dashboard-update rejected: bad secret');
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
            return;
        }

        let body = '';

        req.on('data', (chunk) => {
            body += chunk.toString();
        });

        req.on('end', () => {
            let payload = {};

            try {
                payload = body ? JSON.parse(body) : {};
            } catch {
                payload = {};
            }

            const message = {
                ...(payload || {}),
                // normalize event id casing for clients
                eventId: payload.eventId ?? payload.event_id ?? payload.eventid,
                event_id: payload.event_id ?? payload.eventId ?? payload.eventid,
                emitted_at: new Date().toISOString(),
            };

            console.log('dashboard:update emit', message);
            io.emit('dashboard:update', message);
            io.emit('attendance_confirmed', message);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
        });

        return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
});

const io = new Server(server, {
    cors: {
        origin: allowedOrigin,
        methods: ['GET', 'POST'],
        credentials: false,
    },
});

io.on('connection', (socket) => {
    console.log('client connected', { id: socket.id, ip: socket.handshake.address });
    socket.emit('dashboard:connected', { connected_at: new Date().toISOString() });
});

server.listen(port, host, () => {
    console.log(`Socket.IO server listening on http://${host}:${port}`);
});

server.on('error', (err) => {
    console.error('Server error:', err);
    process.exit(1);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

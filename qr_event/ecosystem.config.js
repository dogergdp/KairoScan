module.exports = {
  apps: [
    {
      name: 'socket-server',
      script: './socket-server.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        SOCKET_IO_PORT: 6002,
        SOCKET_IO_HOST: '0.0.0.0',
        SOCKET_IO_CORS_ORIGIN: process.env.VITE_APP_URL || 'http://localhost',
        SOCKET_IO_SERVER_SECRET: process.env.SOCKET_IO_SERVER_SECRET || '',
      },
      error_file: './storage/logs/socket-server-error.log',
      out_file: './storage/logs/socket-server-out.log',
      log_file: './storage/logs/socket-server-combined.log',
      time: true,
      wait_ready: true,
      listen_timeout: 3000,
      kill_timeout: 5000,
      ignore_watch: ['node_modules', 'storage', 'vendor'],
      watch: false,
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
    },
  ],
};

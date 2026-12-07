import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initRealtime, closeRealtime } from './realtime/realtime.js';

async function start() {
  await connectDB();

  // We create the HTTP server explicitly (instead of app.listen) so Socket.IO can
  // share it: the live notification connection and the REST API use the same port.
  const server = http.createServer(app);
  initRealtime(server);
  server.listen(env.PORT, () => {
    console.log(`API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    await closeRealtime();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});

/**
 * @file server/server.js
 * @description Server entrypoint that connects to MongoDB, auto-seeds demo data
 * when running in local in-memory mode, and starts the HTTP server.
 */

const http = require('http');
const app = require('./app');
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { seedDatabase } = require('./seed/seedData');
const { initSocket } = require('./services/socketService');

/**
 * Boot the database, seed if needed, and start listening on configured port.
 *
 * @returns {Promise<http.Server>} Running HTTP server instance.
 */
async function startServer() {
  const dbInfo = await connectDB();
  console.log(
    `[DB] Connected (${dbInfo.isInMemory ? 'in-memory fallback' : dbInfo.uri})`
  );

  // In-memory instances start empty on every process boot, so seed automatically
  // so coordinators, responders, and reporters can log in immediately.
  if (dbInfo.isInMemory) {
    const seedResult = await seedDatabase({ force: false });
    console.log('[Seed] Auto-seeded in-memory database:', seedResult);
  }

  const server = http.createServer(app);
  initSocket(server);

  server.listen(config.port, () => {
    console.log(
      `[Server] Operation: Save New York API listening on http://localhost:${config.port}`
    );
  });

  const shutdown = async () => {
    console.log('\n[Server] Shutting down gracefully...');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup failure:', err);
  process.exit(1);
});

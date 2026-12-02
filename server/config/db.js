/**
 * @file server/config/db.js
 * @description MongoDB connection manager using Mongoose. Supports standard
 * MONGODB_URI connections as well as an automatic mongodb-memory-server fallback
 * when running locally without a system MongoDB daemon.
 */

const mongoose = require('mongoose');
const config = require('./env');

let memoryServer = null;

/**
 * Connect Mongoose to MongoDB, falling back to an in-memory MongoDB instance
 * when USE_IN_MEMORY_DB is enabled or local MongoDB is unreachable in dev.
 *
 * @returns {Promise<{ isInMemory: boolean, uri: string }>} Connection metadata.
 */
async function connectDB() {
  if (config.useInMemoryDb) {
    return startInMemoryMongo();
  }

  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 4000,
    });
    return { isInMemory: false, uri: config.mongoUri };
  } catch (err) {
    // Allow zero-setup local demos if no external MongoDB server is running.
    if (config.nodeEnv !== 'production') {
      console.warn(
        `[DB] Primary MongoDB unavailable (${err.message}). Starting in-memory MongoDB fallback...`
      );
      return startInMemoryMongo();
    }
    throw err;
  }
}

/**
 * Boot an isolated mongodb-memory-server instance and connect Mongoose to it.
 *
 * @returns {Promise<{ isInMemory: boolean, uri: string }>} In-memory connection info.
 */
async function startInMemoryMongo() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'operation_save_ny' },
  });
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  return { isInMemory: true, uri };
}

/**
 * Gracefully close Mongoose and stop any in-memory MongoDB instance.
 *
 * @returns {Promise<void>}
 */
async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };

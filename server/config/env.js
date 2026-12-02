/**
 * @file server/config/env.js
 * @description Centralized environment configuration loader with safe defaults
 * for local development and hackathon demos.
 */

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

/**
 * Validated runtime configuration object.
 */
const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/operation_save_ny',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET || 'dev_operation_save_ny_jwt_secret_change_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  triageEscalationMinutes: Number(process.env.TRIAGE_ESCALATION_MINUTES) || 10,
  redRealertSeconds: Number(process.env.RED_REALERT_SECONDS) || 45,
};

module.exports = config;

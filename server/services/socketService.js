/**
 * @file server/services/socketService.js
 * @description Real-time Socket.io event hub authenticating clients via JWT
 * and routing live incident updates and RED emergency alerts to authorized
 * role/team rooms.
 */

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const { ROLES } = require('../utils/constants');

let ioInstance = null;

/**
 * Attach Socket.io to an existing HTTP server and configure JWT room routing.
 *
 * @param {import('http').Server} httpServer - Node HTTP server.
 * @returns {Server} Initialized Socket.io server instance.
 */
function initSocket(httpServer) {
  const allowedOrigins = config.clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // Authenticate every WebSocket handshake so rooms mirror backend RBAC.
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required for real-time feed.'));
      }
      const decoded = jwt.verify(token, config.jwtSecret);
      const user = await User.findById(decoded.id).lean();
      if (!user) {
        return next(new Error('User not found.'));
      }
      socket.user = user;
      return next();
    } catch (_err) {
      return next(new Error('Invalid session token.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { _id, role, teamId } = socket.user;
    socket.join(`user:${_id.toString()}`);

    if (role === ROLES.COORDINATOR) {
      socket.join('role:coordinator');
    } else if (role === ROLES.RESPONDER && teamId) {
      socket.join(`team:${teamId.toString()}`);
    }
  });

  return ioInstance;
}

/**
 * Broadcast newly reported incidents to coordinators (plus instant RED alert)
 * and the submitting reporter.
 *
 * @param {object} incident - Populated incident JSON object.
 * @returns {void}
 */
function emitIncidentCreated(incident) {
  if (!ioInstance || !incident) return;

  ioInstance.to('role:coordinator').emit('incident:created', incident);

  const reporterId = incident.reportedBy?._id?.toString() || incident.reportedBy?.toString();
  if (reporterId) {
    ioInstance.to(`user:${reporterId}`).emit('incident:created', incident);
  }

  if (incident.triageLevel === 'red') {
    ioInstance.to('role:coordinator').emit('incident:red_alert', incident);
  }
}

/**
 * Broadcast incident mutations (triage override, dispatch, status progress,
 * resolution) to coordinators, the reporter, and assigned responder teams.
 *
 * @param {object} incident - Populated incident JSON object.
 * @returns {void}
 */
function emitIncidentUpdated(incident) {
  if (!ioInstance || !incident) return;

  ioInstance.to('role:coordinator').emit('incident:updated', incident);

  const reporterId = incident.reportedBy?._id?.toString() || incident.reportedBy?.toString();
  if (reporterId) {
    ioInstance.to(`user:${reporterId}`).emit('incident:updated', incident);
  }

  for (const team of incident.assignedTeams || []) {
    const teamId = team._id?.toString() || team.toString();
    if (teamId) {
      ioInstance.to(`team:${teamId}`).emit('incident:updated', incident);
    }
  }
}

module.exports = {
  initSocket,
  emitIncidentCreated,
  emitIncidentUpdated,
};

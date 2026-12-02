/**
 * @file server/controllers/teamController.js
 * @description Controller exposing response team availability (free vs busy)
 * and active incident assignments.
 */

const Team = require('../models/Team');
const asyncHandler = require('../utils/asyncHandler');
const { TEAM_STATUSES } = require('../utils/constants');

/**
 * List all emergency response teams along with free/busy availability counts.
 *
 * @route GET /api/teams
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const getTeams = asyncHandler(async (req, res) => {
  const { status, type } = req.query;
  const query = {};

  if (status && Object.values(TEAM_STATUSES).includes(status)) {
    query.status = status;
  }
  if (type) {
    query.type = type;
  }

  const teams = await Team.find(query)
    .populate('currentIncidentId', 'type triageLevel status location.area location.address')
    .sort({ status: 1, type: 1, name: 1 });

  const allTeams = await Team.find({}, 'status');
  const freeCount = allTeams.filter((t) => t.status === TEAM_STATUSES.FREE).length;
  const busyCount = allTeams.length - freeCount;

  res.json({
    success: true,
    teams,
    summary: {
      total: allTeams.length,
      free: freeCount,
      busy: busyCount,
    },
  });
});

module.exports = { getTeams };

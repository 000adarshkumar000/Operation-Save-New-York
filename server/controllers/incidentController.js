/**
 * @file server/controllers/incidentController.js
 * @description Incident lifecycle controller covering reporting, automated triage,
 * waiting-time escalation, RBAC-scoped priority queries, coordinator overrides,
 * conflict-safe team dispatch, and resolution with automatic team release.
 */

const Incident = require('../models/Incident');
const Team = require('../models/Team');
const config = require('../config/env');
const {
  ROLES,
  TRIAGE_PRIORITY,
  TEAM_STATUSES,
  INCIDENT_STATUSES,
} = require('../utils/constants');
const {
  evaluateTriage,
  applyWaitingTimeEscalation,
} = require('../services/triageEngine');
const { matchTeams } = require('../services/teamMatcher');
const { findPotentialDuplicates } = require('../services/duplicateDetector');
const {
  emitIncidentCreated,
  emitIncidentUpdated,
} = require('../services/socketService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Populate standard references on an Incident query or document.
 *
 * @param {import('mongoose').Query | import('mongoose').Document} target - Query or document.
 * @returns {Promise<any>} Populated query/document.
 */
function populateIncident(target) {
  return target
    .populate('reportedBy', 'name email role')
    .populate('assignedTeams', 'name type status stationArea')
    .populate('acknowledgedBy', 'name email');
}

/**
 * Enforce per-role read permissions on a single incident document.
 *
 * @param {object} incident - Mongoose Incident document.
 * @param {object} user - Authenticated req.user document.
 * @throws {AppError} 403 if the user is not authorized to view this incident.
 */
function assertCanAccessIncident(incident, user) {
  if (user.role === ROLES.COORDINATOR) {
    return;
  }

  if (user.role === ROLES.REPORTER) {
    const reporterId = incident.reportedBy?._id?.toString() || incident.reportedBy?.toString();
    if (reporterId !== user._id.toString()) {
      throw new AppError('Access denied: reporters may only view their own incidents.', 403);
    }
    return;
  }

  if (user.role === ROLES.RESPONDER) {
    const userTeamId = user.teamId?._id?.toString() || user.teamId?.toString();
    const isAssigned =
      Boolean(userTeamId) &&
      incident.assignedTeams.some(
        (t) => (t._id?.toString() || t.toString()) === userTeamId
      );
    if (!isAssigned) {
      throw new AppError(
        'Access denied: responders may only view incidents assigned to their team.',
        403
      );
    }
    return;
  }

  throw new AppError('Unauthorized role.', 403);
}

/**
 * Evaluate live waiting-time escalation against each active incident whose
 * triage level has not been manually overridden by a coordinator.
 *
 * @param {Array<object>} incidents - Incident documents loaded from MongoDB.
 * @returns {Promise<void>}
 */
async function syncWaitingEscalations(incidents) {
  const now = Date.now();
  const updates = [];

  for (const incident of incidents) {
    if (incident.status === 'Resolved' || incident.triageOverridden) {
      continue;
    }

    const waitingMinutes = Math.max(
      0,
      (now - new Date(incident.createdAt).getTime()) / 60000
    );

    // Evaluate against suggestedTriageLevel so an incident escalates at most
    // one level rather than compounding on every subsequent poll.
    const { level: escalatedLevel, escalated } = applyWaitingTimeEscalation(
      incident.suggestedTriageLevel,
      waitingMinutes,
      config.triageEscalationMinutes,
      incident.status
    );

    if (escalated && escalatedLevel !== incident.triageLevel) {
      const prevLevel = incident.triageLevel;
      incident.triageLevel = escalatedLevel;
      incident.suggestedTeamTypes = matchTeams({
        type: incident.type,
        triageLevel: escalatedLevel,
        peopleAffected: incident.peopleAffected,
        hasVulnerablePeople: incident.hasVulnerablePeople,
        vulnerableGroups: incident.vulnerableGroups,
        canSpread: incident.canSpread,
      }).suggestedTeamTypes;

      incident.statusHistory.push({
        status: incident.status,
        changedBy: null,
        changedByName: 'Triage Engine',
        note: `Auto-escalated triage from ${prevLevel.toUpperCase()} to ${escalatedLevel.toUpperCase()} after waiting ${Math.floor(waitingMinutes)}m.`,
        timestamp: new Date(),
      });

      updates.push(incident.save());
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

/**
 * Create a new emergency incident, run automated triage & team matching, and
 * persist initial timestamped history.
 *
 * @route POST /api/incidents
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const createIncident = asyncHandler(async (req, res) => {
  const {
    type,
    description,
    location,
    peopleAffected = 1,
    hasVulnerablePeople = false,
    vulnerableGroups = [],
    canSpread = false,
    severity = 'moderate',
  } = req.body;

  const normalizedVulnerableGroups = Array.isArray(vulnerableGroups)
    ? vulnerableGroups
    : [];
  const effectiveHasVulnerable =
    Boolean(hasVulnerablePeople) || normalizedVulnerableGroups.length > 0;

  const triage = evaluateTriage({
    type,
    peopleAffected,
    canSpread: Boolean(canSpread),
    hasVulnerablePeople: effectiveHasVulnerable,
    vulnerableGroups: normalizedVulnerableGroups,
    severity,
    waitingMinutes: 0,
    escalationThresholdMinutes: config.triageEscalationMinutes,
  });

  const teamMatch = matchTeams({
    type,
    triageLevel: triage.triageLevel,
    peopleAffected,
    hasVulnerablePeople: effectiveHasVulnerable,
    vulnerableGroups: normalizedVulnerableGroups,
    canSpread: Boolean(canSpread),
  });

  const incident = await Incident.create({
    type,
    description: description.trim(),
    location: {
      address: location.address.trim(),
      area: (location.area || 'Manhattan').trim(),
      lat:
        location.lat !== undefined && location.lat !== null && location.lat !== ''
          ? Number(location.lat)
          : null,
      lng:
        location.lng !== undefined && location.lng !== null && location.lng !== ''
          ? Number(location.lng)
          : null,
    },
    peopleAffected: Number(peopleAffected),
    hasVulnerablePeople: effectiveHasVulnerable,
    vulnerableGroups: normalizedVulnerableGroups,
    canSpread: Boolean(canSpread),
    severity,
    triageScore: triage.score,
    suggestedTriageLevel: triage.baseLevel,
    triageLevel: triage.triageLevel,
    suggestedTeamTypes: teamMatch.suggestedTeamTypes,
    status: 'Reported',
    reportedBy: req.user._id,
    statusHistory: [
      {
        status: 'Reported',
        changedBy: req.user._id,
        changedByName: req.user.name,
        note: `Incident reported. Auto-triaged as ${triage.triageLevel.toUpperCase()} (score ${triage.score}).`,
        timestamp: new Date(),
      },
    ],
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  const potentialDuplicates = await findPotentialDuplicates({
    type,
    location: incident.location,
  });
  // Exclude the newly created incident itself from duplicate suggestions.
  const otherDuplicates = potentialDuplicates.filter(
    (dup) => dup._id.toString() !== incident._id.toString()
  );

  emitIncidentCreated(populated.toJSON());

  res.status(201).json({
    success: true,
    incident: populated,
    triageDetails: triage,
    teamRecommendation: teamMatch,
    potentialDuplicates: otherDuplicates,
  });
});

/**
 * Pre-flight endpoint checking if an active incident of the same type already
 * exists nearby within a short time window.
 *
 * @route POST /api/incidents/check-duplicate
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const checkDuplicateIncident = asyncHandler(async (req, res) => {
  const { type, location } = req.body;
  const candidates = await findPotentialDuplicates({
    type,
    location: {
      address: location?.address || '',
      area: location?.area || 'Manhattan',
      lat:
        location?.lat !== undefined && location?.lat !== null && location?.lat !== ''
          ? Number(location.lat)
          : null,
      lng:
        location?.lng !== undefined && location?.lng !== null && location?.lng !== ''
          ? Number(location.lng)
          : null,
    },
  });

  res.json({
    success: true,
    hasPotentialDuplicate: candidates.length > 0,
    candidates,
  });
});

/**
 * Fetch incidents scoped strictly to the caller's role, apply live waiting-time
 * escalation, filter/search, sort by triage priority + wait duration, and
 * return dashboard summary metrics.
 *
 * @route GET /api/incidents
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const getIncidents = asyncHandler(async (req, res) => {
  const { type, area, status, triageLevel, search } = req.query;

  // Base role-isolation filter cannot be bypassed by client query parameters.
  const roleFilter = {};
  if (req.user.role === ROLES.REPORTER) {
    roleFilter.reportedBy = req.user._id;
  } else if (req.user.role === ROLES.RESPONDER) {
    const teamId = req.user.teamId?._id || req.user.teamId;
    if (!teamId) {
      return res.json({
        success: true,
        incidents: [],
        summary: { active: 0, critical: 0, resolved: 0, freeTeams: 0, totalTeams: 0 },
      });
    }
    roleFilter.assignedTeams = teamId;
  }

  // First load role-scoped incidents so waiting-time escalations and summary
  // counters accurately reflect the user's complete accessible queue.
  const allScopedIncidents = await populateIncident(Incident.find(roleFilter));
  await syncWaitingEscalations(allScopedIncidents);

  const now = Date.now();
  const matchesFilters = (inc) => {
    if (type && inc.type !== type) return false;
    if (area && inc.location?.area?.toLowerCase() !== area.toLowerCase()) return false;
    if (status && inc.status !== status) return false;
    if (triageLevel && inc.triageLevel !== triageLevel) return false;
    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      const haystack = [
        inc.description,
        inc.type,
        inc.location?.address,
        inc.location?.area,
        inc.triageLevel,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  };

  // Sort active incidents first, then highest triage priority, then longest waiting time.
  const filtered = allScopedIncidents
    .filter(matchesFilters)
    .sort((a, b) => {
      const aResolved = a.status === 'Resolved' ? 1 : 0;
      const bResolved = b.status === 'Resolved' ? 1 : 0;
      if (aResolved !== bResolved) return aResolved - bResolved;

      const prioDiff =
        (TRIAGE_PRIORITY[b.triageLevel] || 0) -
        (TRIAGE_PRIORITY[a.triageLevel] || 0);
      if (prioDiff !== 0) return prioDiff;

      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    })
    .map((inc) => {
      const obj = inc.toJSON();
      obj.waitingMinutes = Math.max(
        0,
        Math.floor((now - new Date(inc.createdAt).getTime()) / 60000)
      );
      return obj;
    });

  const [freeTeams, totalTeams] = await Promise.all([
    Team.countDocuments({ status: TEAM_STATUSES.FREE }),
    Team.countDocuments(),
  ]);

  const active = allScopedIncidents.filter((i) => i.status !== 'Resolved').length;
  const critical = allScopedIncidents.filter(
    (i) => i.status !== 'Resolved' && i.triageLevel === 'red'
  ).length;
  const resolved = allScopedIncidents.filter((i) => i.status === 'Resolved').length;

  return res.json({
    success: true,
    incidents: filtered,
    summary: {
      active,
      critical,
      resolved,
      freeTeams,
      totalTeams,
    },
  });
});

/**
 * Retrieve a single incident with role-based access enforcement and live
 * team-matching guidance.
 *
 * @route GET /api/incidents/:id
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await populateIncident(Incident.findById(req.params.id));
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertCanAccessIncident(incident, req.user);
  await syncWaitingEscalations([incident]);

  const teamRecommendation = matchTeams({
    type: incident.type,
    triageLevel: incident.triageLevel,
    peopleAffected: incident.peopleAffected,
    hasVulnerablePeople: incident.hasVulnerablePeople,
    vulnerableGroups: incident.vulnerableGroups,
    canSpread: incident.canSpread,
  });

  const payload = incident.toJSON();
  payload.waitingMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(incident.createdAt).getTime()) / 60000)
  );

  res.json({
    success: true,
    incident: payload,
    teamRecommendation,
  });
});

/**
 * Allow a coordinator to override the automated triage level and record an
 * audit trail entry.
 *
 * @route PATCH /api/incidents/:id/triage
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const overrideTriage = asyncHandler(async (req, res) => {
  const { triageLevel, note } = req.body;
  const incident = await Incident.findById(req.params.id);

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const prevLevel = incident.triageLevel;
  incident.triageLevel = triageLevel;
  incident.triageOverridden = true;
  if (triageLevel === 'red' && prevLevel !== 'red') {
    incident.redAlertAcknowledged = false;
  }

  incident.suggestedTeamTypes = matchTeams({
    type: incident.type,
    triageLevel,
    peopleAffected: incident.peopleAffected,
    hasVulnerablePeople: incident.hasVulnerablePeople,
    vulnerableGroups: incident.vulnerableGroups,
    canSpread: incident.canSpread,
  }).suggestedTeamTypes;

  incident.statusHistory.push({
    status: incident.status,
    changedBy: req.user._id,
    changedByName: req.user.name,
    note:
      note?.trim() ||
      `Coordinator overrode triage level from ${prevLevel.toUpperCase()} to ${triageLevel.toUpperCase()}.`,
    timestamp: new Date(),
  });

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  emitIncidentUpdated(populated.toJSON());

  res.json({
    success: true,
    incident: populated,
  });
});

/**
 * Acknowledge a RED-level emergency alarm so coordinator dashboards stop
 * re-alerting for this incident.
 *
 * @route PATCH /api/incidents/:id/acknowledge
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const acknowledgeRedAlert = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  incident.redAlertAcknowledged = true;
  incident.acknowledgedBy = req.user._id;
  incident.acknowledgedAt = new Date();
  incident.statusHistory.push({
    status: incident.status,
    changedBy: req.user._id,
    changedByName: req.user.name,
    note: 'RED emergency alert acknowledged by coordinator.',
    timestamp: new Date(),
  });

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  emitIncidentUpdated(populated.toJSON());

  res.json({
    success: true,
    incident: populated,
  });
});

/**
 * Assign one or more free response teams to an active incident using an atomic
 * conditional update to prevent double-booking under concurrent requests.
 *
 * @route POST /api/incidents/:id/assign
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const assignTeams = asyncHandler(async (req, res) => {
  const { teamIds } = req.body;
  const uniqueTeamIds = [...new Set(teamIds.map(String))];

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  if (incident.status === 'Resolved') {
    throw new AppError('Cannot assign teams to an already resolved incident.', 400);
  }

  const alreadyAssignedIds = new Set(incident.assignedTeams.map((id) => id.toString()));
  const newTeamIds = uniqueTeamIds.filter((id) => !alreadyAssignedIds.has(id));

  if (newTeamIds.length === 0) {
    throw new AppError('Selected team(s) are already assigned to this incident.', 400);
  }

  const teamsToAssign = await Team.find({ _id: { $in: newTeamIds } });
  if (teamsToAssign.length !== newTeamIds.length) {
    throw new AppError('One or more selected response teams do not exist.', 404);
  }

  const alreadyBusy = teamsToAssign.filter((t) => t.status !== TEAM_STATUSES.FREE);
  if (alreadyBusy.length > 0) {
    throw new AppError(
      `Double-booking prevented: ${alreadyBusy.map((t) => t.name).join(', ')} currently busy.`,
      409
    );
  }

  // Atomic check-and-set: only claim teams that are STILL free at write time so
  // two coordinators cannot double-book the same unit simultaneously.
  const claimResult = await Team.updateMany(
    { _id: { $in: newTeamIds }, status: TEAM_STATUSES.FREE },
    { $set: { status: TEAM_STATUSES.BUSY, currentIncidentId: incident._id } }
  );

  if (claimResult.modifiedCount !== newTeamIds.length) {
    // Roll back any partial claim from this call before returning a 409 conflict.
    await Team.updateMany(
      { _id: { $in: newTeamIds }, currentIncidentId: incident._id },
      { $set: { status: TEAM_STATUSES.FREE, currentIncidentId: null } }
    );
    throw new AppError(
      'One or more selected teams were just dispatched to another incident. Refresh and try again.',
      409
    );
  }

  incident.assignedTeams.push(...newTeamIds);
  if (incident.status === 'Reported') {
    incident.status = 'Dispatched';
  }
  if (incident.triageLevel === 'red' && !incident.redAlertAcknowledged) {
    incident.redAlertAcknowledged = true;
    incident.acknowledgedBy = req.user._id;
    incident.acknowledgedAt = new Date();
  }

  incident.statusHistory.push({
    status: incident.status,
    changedBy: req.user._id,
    changedByName: req.user.name,
    note: `Dispatched teams: ${teamsToAssign.map((t) => t.name).join(', ')}.`,
    timestamp: new Date(),
  });

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  emitIncidentUpdated(populated.toJSON());

  res.json({
    success: true,
    incident: populated,
  });
});

/**
 * Update an incident's workflow status. When marked Resolved, automatically
 * frees all assigned teams so they return to the available pool.
 *
 * @route PATCH /api/incidents/:id/status
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const updateIncidentStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  if (!INCIDENT_STATUSES.includes(status)) {
    throw new AppError(`Invalid status "${status}".`, 400);
  }

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  // Responders may update progress ONLY on incidents assigned to their own team.
  if (req.user.role === ROLES.RESPONDER) {
    const userTeamId = req.user.teamId?._id?.toString() || req.user.teamId?.toString();
    const isAssigned =
      Boolean(userTeamId) &&
      incident.assignedTeams.some((id) => id.toString() === userTeamId);
    if (!isAssigned) {
      throw new AppError(
        'Access denied: you can only update incidents assigned to your team.',
        403
      );
    }
  }

  if (incident.status === 'Resolved' && status !== 'Resolved') {
    throw new AppError('Resolved incidents cannot be reopened directly.', 400);
  }

  const prevStatus = incident.status;
  incident.status = status;

  let releaseNote = '';
  if (status === 'Resolved' && prevStatus !== 'Resolved') {
    incident.resolvedAt = new Date();
    if (incident.assignedTeams.length > 0) {
      await Team.updateMany(
        { _id: { $in: incident.assignedTeams } },
        { $set: { status: TEAM_STATUSES.FREE, currentIncidentId: null } }
      );
      releaseNote = ' Assigned response teams marked free.';
    }
  }

  incident.statusHistory.push({
    status,
    changedBy: req.user._id,
    changedByName: req.user.name,
    note:
      (note?.trim() || `Status updated from ${prevStatus} to ${status}.`) +
      releaseNote,
    timestamp: new Date(),
  });

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  emitIncidentUpdated(populated.toJSON());

  res.json({
    success: true,
    incident: populated,
  });
});

module.exports = {
  createIncident,
  checkDuplicateIncident,
  getIncidents,
  getIncidentById,
  overrideTriage,
  acknowledgeRedAlert,
  assignTeams,
  updateIncidentStatus,
};

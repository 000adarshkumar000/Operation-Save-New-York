/**
 * @file server/seed/seedData.js
 * @description Idempotent seed utility creating NYC response teams across all
 * 8 specialties, demo RBAC user accounts, and realistic sample incidents
 * including the Green pregnancy transport and Red building-fire scenarios.
 */

const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Team = require('../models/Team');
const Incident = require('../models/Incident');
const { evaluateTriage } = require('../services/triageEngine');
const { matchTeams } = require('../services/teamMatcher');
const { ROLES, TEAM_STATUSES } = require('../utils/constants');

const DEMO_PASSWORD = 'Password123!';

/**
 * Populate the database with demo teams, users, and incidents.
 *
 * @param {{ force?: boolean }} [options] - Pass force=true to wipe and re-seed.
 * @returns {Promise<{ seeded: boolean, teams: number, users: number, incidents: number }>}
 */
async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return {
      seeded: false,
      teams: await Team.countDocuments(),
      users: existingUsers,
      incidents: await Incident.countDocuments(),
    };
  }

  if (force) {
    await Promise.all([
      Incident.deleteMany({}),
      User.deleteMany({}),
      Team.deleteMany({}),
    ]);
  }

  // 1. Create 10 response teams covering all 8 required specialties.
  const teamSpecs = [
    { name: 'Engine 14 - Midtown Fire', type: 'Fire brigade', stationArea: 'Manhattan' },
    { name: 'Ladder 24 - Downtown Fire', type: 'Fire brigade', stationArea: 'Manhattan' },
    { name: 'EMS Unit 101 - Bellevue', type: 'Ambulance/EMS', stationArea: 'Manhattan' },
    { name: 'EMS Unit 204 - Brooklyn', type: 'Ambulance/EMS', stationArea: 'Brooklyn' },
    { name: 'Paramedic Alpha - Manhattan', type: 'Paramedic unit', stationArea: 'Manhattan' },
    { name: 'USAR Task Force 1', type: 'Search and rescue', stationArea: 'Queens' },
    { name: 'NYPD ESU Traffic 7', type: 'Police/traffic control', stationArea: 'Manhattan' },
    { name: 'FDNY Hazmat Unit 1', type: 'Hazmat', stationArea: 'Brooklyn' },
    { name: 'NYC OEM Disaster Core', type: 'Disaster response team', stationArea: 'Manhattan' },
    { name: 'ConEd Emergency Utility 3', type: 'Utility crew', stationArea: 'Bronx' },
  ];

  const teams = await Team.insertMany(teamSpecs);
  const teamByName = Object.fromEntries(teams.map((t) => [t.name, t]));

  // 2. Create demo user accounts for Reporter, Coordinator, and Responders.
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = await User.insertMany([
    {
      name: 'Maya Lin (Citizen Reporter)',
      email: 'reporter@ny.gov',
      passwordHash,
      role: ROLES.REPORTER,
    },
    {
      name: 'Capt. Marcus Vance',
      email: 'coordinator@ny.gov',
      passwordHash,
      role: ROLES.COORDINATOR,
    },
    {
      name: 'Lt. Elena Rostova',
      email: 'responder.fire@ny.gov',
      passwordHash,
      role: ROLES.RESPONDER,
      teamId: teamByName['Engine 14 - Midtown Fire']._id,
    },
    {
      name: 'Dr. Devon Brooks',
      email: 'responder.ems@ny.gov',
      passwordHash,
      role: ROLES.RESPONDER,
      teamId: teamByName['EMS Unit 101 - Bellevue']._id,
    },
    {
      name: 'Sgt. Tariq Ali',
      email: 'responder.rescue@ny.gov',
      passwordHash,
      role: ROLES.RESPONDER,
      teamId: teamByName['USAR Task Force 1']._id,
    },
  ]);

  const reporter = users[0];
  const coordinator = users[1];

  // 3. Build sample incidents through the real triage + team matcher pipeline.
  const now = Date.now();
  const minutesAgo = (m) => new Date(now - m * 60000);

  const sampleSpecs = [
    {
      type: 'fire',
      description:
        'Five-story residential building on fire with thick smoke on upper floors and multiple residents trapped inside.',
      location: {
        address: '142 Delancey St, Lower East Side, New York, NY',
        area: 'Manhattan',
        lat: 40.7186,
        lng: -73.9879,
      },
      peopleAffected: 18,
      hasVulnerablePeople: true,
      vulnerableGroups: ['trapped', 'elderly'],
      canSpread: true,
      severity: 'critical',
      status: 'Reported',
      redAlertAcknowledged: false,
      createdAt: minutesAgo(2),
    },
    {
      type: 'medical',
      description:
        'Pregnant woman in stable condition needing priority medical transport to Mount Sinai West maternity ward.',
      location: {
        address: '425 W 59th St, Midtown West, New York, NY',
        area: 'Manhattan',
        lat: 40.7699,
        lng: -73.9866,
      },
      peopleAffected: 1,
      hasVulnerablePeople: true,
      vulnerableGroups: ['pregnant'],
      canSpread: false,
      severity: 'low',
      status: 'Reported',
      createdAt: minutesAgo(4),
    },
    {
      type: 'gas_leak',
      description:
        'Strong natural gas odor spreading across two brownstone basements near construction trench.',
      location: {
        address: '88 Montague St, Brooklyn Heights, Brooklyn, NY',
        area: 'Brooklyn',
        lat: 40.6946,
        lng: -73.9949,
      },
      peopleAffected: 5,
      hasVulnerablePeople: false,
      vulnerableGroups: [],
      canSpread: true,
      severity: 'moderate',
      status: 'Reported',
      createdAt: minutesAgo(6),
    },
    {
      type: 'road_accident',
      description:
        'Two-vehicle collision blocking right lane on Queens Blvd; two passengers with minor injuries awaiting transport.',
      location: {
        address: '82-15 Queens Blvd, Elmhurst, Queens, NY',
        area: 'Queens',
        lat: 40.7376,
        lng: -73.8806,
      },
      peopleAffected: 2,
      hasVulnerablePeople: false,
      vulnerableGroups: [],
      canSpread: false,
      severity: 'moderate',
      status: 'Dispatched',
      assignedTeamNames: ['EMS Unit 204 - Brooklyn'],
      createdAt: minutesAgo(8),
    },
    {
      type: 'medical',
      description:
        'Elderly pedestrian experienced dizziness near subway entrance; stabilized and transported safely.',
      location: {
        address: '2100 Broadway, Upper West Side, New York, NY',
        area: 'Manhattan',
        lat: 40.7794,
        lng: -73.9818,
      },
      peopleAffected: 1,
      hasVulnerablePeople: true,
      vulnerableGroups: ['elderly'],
      canSpread: false,
      severity: 'moderate',
      status: 'Resolved',
      createdAt: minutesAgo(45),
      resolvedAt: minutesAgo(20),
    },
  ];

  const createdIncidents = [];
  for (const spec of sampleSpecs) {
    const triage = evaluateTriage({
      type: spec.type,
      peopleAffected: spec.peopleAffected,
      canSpread: spec.canSpread,
      hasVulnerablePeople: spec.hasVulnerablePeople,
      vulnerableGroups: spec.vulnerableGroups,
      severity: spec.severity,
      waitingMinutes: 0,
      status: spec.status,
    });

    const match = matchTeams({
      type: spec.type,
      triageLevel: triage.triageLevel,
      peopleAffected: spec.peopleAffected,
      hasVulnerablePeople: spec.hasVulnerablePeople,
      vulnerableGroups: spec.vulnerableGroups,
      canSpread: spec.canSpread,
    });

    const assignedTeamIds = (spec.assignedTeamNames || []).map(
      (name) => teamByName[name]._id
    );

    const statusHistory = [
      {
        status: 'Reported',
        changedBy: reporter._id,
        changedByName: reporter.name,
        note: `Incident reported. Auto-triaged as ${triage.triageLevel.toUpperCase()} (score ${triage.score}).`,
        timestamp: spec.createdAt,
      },
    ];

    if (spec.status === 'Dispatched' && assignedTeamIds.length > 0) {
      statusHistory.push({
        status: 'Dispatched',
        changedBy: coordinator._id,
        changedByName: coordinator.name,
        note: `Dispatched teams: ${spec.assignedTeamNames.join(', ')}.`,
        timestamp: new Date(spec.createdAt.getTime() + 2 * 60000),
      });
    }

    if (spec.status === 'Resolved') {
      statusHistory.push({
        status: 'Dispatched',
        changedBy: coordinator._id,
        changedByName: coordinator.name,
        note: 'Dispatched EMS unit.',
        timestamp: new Date(spec.createdAt.getTime() + 3 * 60000),
      });
      statusHistory.push({
        status: 'Resolved',
        changedBy: coordinator._id,
        changedByName: coordinator.name,
        note: 'Patient treated and safely transported. Assigned response teams marked free.',
        timestamp: spec.resolvedAt,
      });
    }

    const doc = await Incident.create({
      type: spec.type,
      description: spec.description,
      location: spec.location,
      peopleAffected: spec.peopleAffected,
      hasVulnerablePeople: spec.hasVulnerablePeople,
      vulnerableGroups: spec.vulnerableGroups,
      canSpread: spec.canSpread,
      severity: spec.severity,
      triageScore: triage.score,
      suggestedTriageLevel: triage.baseLevel,
      triageLevel: triage.triageLevel,
      suggestedTeamTypes: match.suggestedTeamTypes,
      redAlertAcknowledged: Boolean(spec.redAlertAcknowledged),
      status: spec.status,
      assignedTeams: assignedTeamIds,
      reportedBy: reporter._id,
      resolvedAt: spec.resolvedAt || null,
      statusHistory,
      createdAt: spec.createdAt,
      updatedAt: spec.resolvedAt || spec.createdAt,
    });

    if (assignedTeamIds.length > 0 && spec.status !== 'Resolved') {
      await Team.updateMany(
        { _id: { $in: assignedTeamIds } },
        { $set: { status: TEAM_STATUSES.BUSY, currentIncidentId: doc._id } }
      );
    }

    createdIncidents.push(doc);
  }

  return {
    seeded: true,
    teams: teams.length,
    users: users.length,
    incidents: createdIncidents.length,
  };
}

// Allow running directly via `npm run seed` against an external MongoDB instance.
if (require.main === module) {
  (async () => {
    try {
      const dbInfo = await connectDB();
      const result = await seedDatabase({ force: true });
      console.log(
        `[Seed] Database (${dbInfo.isInMemory ? 'in-memory' : 'MongoDB'}) seeded:`,
        result
      );
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase, DEMO_PASSWORD };

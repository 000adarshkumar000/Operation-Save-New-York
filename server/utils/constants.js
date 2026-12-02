/**
 * @file server/utils/constants.js
 * @description Domain constants shared across models, services, and controllers
 * for Operation: Save New York.
 */

const ROLES = Object.freeze({
  REPORTER: 'reporter',
  COORDINATOR: 'coordinator',
  RESPONDER: 'responder',
});

const INCIDENT_TYPES = Object.freeze([
  'medical',
  'fire',
  'explosion',
  'collapse',
  'road_accident',
  'gas_leak',
  'natural_disaster',
]);

const TRIAGE_LEVELS = Object.freeze(['red', 'orange', 'yellow', 'green']);

// Numeric priority used to sort incidents from most critical (4) to lowest (1).
const TRIAGE_PRIORITY = Object.freeze({
  red: 4,
  orange: 3,
  yellow: 2,
  green: 1,
});

const INCIDENT_STATUSES = Object.freeze([
  'Reported',
  'Dispatched',
  'In Progress',
  'Resolved',
]);

const TEAM_TYPES = Object.freeze([
  'Ambulance/EMS',
  'Fire brigade',
  'Paramedic unit',
  'Search and rescue',
  'Hazmat',
  'Police/traffic control',
  'Disaster response team',
  'Utility crew',
]);

const TEAM_STATUSES = Object.freeze({
  FREE: 'free',
  BUSY: 'busy',
});

const VULNERABLE_GROUPS = Object.freeze([
  'pregnant',
  'child',
  'elderly',
  'trapped',
]);

const SEVERITY_LEVELS = Object.freeze([
  'low',
  'moderate',
  'high',
  'critical',
]);

module.exports = {
  ROLES,
  INCIDENT_TYPES,
  TRIAGE_LEVELS,
  TRIAGE_PRIORITY,
  INCIDENT_STATUSES,
  TEAM_TYPES,
  TEAM_STATUSES,
  VULNERABLE_GROUPS,
  SEVERITY_LEVELS,
};

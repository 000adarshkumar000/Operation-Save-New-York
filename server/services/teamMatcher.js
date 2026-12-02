/**
 * @file server/services/teamMatcher.js
 * @description Pure team-matching module mapping emergency incident types and
 * triage context to the required NYC response team categories.
 */

const { TEAM_TYPES } = require('../utils/constants');

/**
 * Base team-type mapping per incident category aligned with dispatch protocols.
 */
const BASE_TEAM_MAPPING = Object.freeze({
  medical: ['Ambulance/EMS'],
  fire: ['Fire brigade', 'Ambulance/EMS', 'Paramedic unit'],
  collapse: [
    'Search and rescue',
    'Ambulance/EMS',
    'Paramedic unit',
    'Utility crew',
  ],
  explosion: [
    'Fire brigade',
    'Hazmat',
    'Police/traffic control',
    'Ambulance/EMS',
  ],
  natural_disaster: [
    'Disaster response team',
    'Search and rescue',
    'Ambulance/EMS',
    'Police/traffic control',
    'Utility crew',
  ],
  road_accident: ['Ambulance/EMS', 'Police/traffic control'],
  gas_leak: ['Hazmat', 'Fire brigade', 'Utility crew'],
});

/**
 * Determine the recommended response team types and guidance for an incident.
 *
 * @param {object} incident - Incident characteristics.
 * @param {string} incident.type - Incident type.
 * @param {'red'|'orange'|'yellow'|'green'} [incident.triageLevel='yellow'] - Evaluated triage level.
 * @param {number} [incident.peopleAffected=1] - Number of people impacted.
 * @param {boolean} [incident.hasVulnerablePeople=false] - Whether vulnerable people are involved.
 * @param {string[]} [incident.vulnerableGroups=[]] - Vulnerable group tags.
 * @param {boolean} [incident.canSpread=false] - Whether incident can spread.
 * @returns {{
 *   suggestedTeamTypes: string[],
 *   recommendedUnitCount: number,
 *   rationale: string
 * }} Ordered unique list of suggested team types and dispatch guidance.
 */
function matchTeams(incident) {
  const {
    type,
    triageLevel = 'yellow',
    peopleAffected = 1,
    hasVulnerablePeople = false,
    vulnerableGroups = [],
    canSpread = false,
  } = incident || {};

  const suggested = new Set(BASE_TEAM_MAPPING[type] || ['Ambulance/EMS']);
  const count = Math.max(1, Number(peopleAffected) || 1);
  const groups = Array.isArray(vulnerableGroups) ? vulnerableGroups : [];

  // Escalate team mix for multi-casualty, spreading, or trapped-victim scenarios.
  if (type === 'fire' && (triageLevel === 'red' || count >= 5 || canSpread || groups.includes('trapped'))) {
    suggested.add('Police/traffic control');
    suggested.add('Search and rescue');
  }

  if (type === 'medical' && (triageLevel === 'red' || triageLevel === 'orange' || count >= 4)) {
    suggested.add('Paramedic unit');
    if (triageLevel === 'red') {
      suggested.add('Police/traffic control');
    }
  }

  if (type === 'explosion' && (triageLevel === 'red' || count >= 5 || groups.includes('trapped'))) {
    suggested.add('Paramedic unit');
    suggested.add('Search and rescue');
  }

  if (type === 'collapse' && (triageLevel === 'red' || canSpread)) {
    suggested.add('Fire brigade');
    suggested.add('Police/traffic control');
  }

  if (type === 'road_accident' && (triageLevel === 'red' || triageLevel === 'orange' || groups.includes('trapped'))) {
    suggested.add('Paramedic unit');
    suggested.add('Fire brigade');
    if (groups.includes('trapped')) {
      suggested.add('Search and rescue');
    }
  }

  if (type === 'gas_leak' && (triageLevel === 'red' || triageLevel === 'orange' || canSpread)) {
    suggested.add('Police/traffic control');
    suggested.add('Ambulance/EMS');
  }

  // Filter strictly to canonical team types while preserving deterministic order.
  const orderedTypes = Array.from(suggested).filter((t) => TEAM_TYPES.includes(t));

  const recommendedUnitCount =
    triageLevel === 'green'
      ? 1
      : triageLevel === 'yellow'
        ? Math.max(1, Math.min(2, orderedTypes.length))
        : triageLevel === 'orange'
          ? Math.max(2, Math.min(4, orderedTypes.length))
          : orderedTypes.length;

  let rationale = 'Standard single-unit dispatch for contained incident.';
  if (triageLevel === 'red') {
    rationale = 'Multi-team city-scale emergency dispatch and perimeter control required.';
  } else if (triageLevel === 'orange') {
    rationale = 'Multi-unit response recommended to contain spreading or serious hazard.';
  } else if (triageLevel === 'yellow') {
    rationale = 'Urgent contained incident; primary response unit required.';
  } else if (type === 'medical' && hasVulnerablePeople && count === 1) {
    rationale = 'Stable single-patient transport; one Ambulance/EMS unit suggested.';
  }

  return {
    suggestedTeamTypes: orderedTypes,
    recommendedUnitCount,
    rationale,
  };
}

module.exports = { matchTeams, BASE_TEAM_MAPPING };

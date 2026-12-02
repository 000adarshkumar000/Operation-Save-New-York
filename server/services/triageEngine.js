/**
 * @file server/services/triageEngine.js
 * @description Pure, deterministic emergency triage scoring engine for
 * Operation: Save New York. Computes a numeric urgency score and colour-coded
 * triage level (red | orange | yellow | green) from incident attributes and
 * waiting time, supporting automatic single-step waiting-time escalation.
 */

const { TRIAGE_LEVELS } = require('../utils/constants');

const TYPE_BASE_SCORES = Object.freeze({
  explosion: 45,
  collapse: 45,
  natural_disaster: 45,
  fire: 35,
  gas_leak: 30,
  road_accident: 22,
  medical: 10,
});

const SEVERITY_SCORES = Object.freeze({
  low: 0,
  moderate: 6,
  high: 14,
  critical: 24,
});

// Ordered lowest -> highest so waiting-time escalation can step up by index.
const ESCALATION_ORDER = Object.freeze(['green', 'yellow', 'orange', 'red']);

/**
 * Compute the people-affected score contribution using tiered thresholds so
 * mass-casualty incidents rapidly separate from single-person calls.
 *
 * @param {number} peopleAffected - Number of individuals impacted (>= 1).
 * @returns {number} Score contribution between 0 and 42.
 */
function scorePeopleAffected(peopleAffected) {
  const count = Math.max(1, Number(peopleAffected) || 1);
  if (count >= 25) return 42;
  if (count >= 10) return 32;
  if (count >= 5) return 20;
  if (count >= 2) return 10;
  return 0;
}

/**
 * Compute vulnerability contribution. Being physically trapped receives a high
 * immediate weight, while other vulnerable groups (pregnant, child, elderly)
 * add moderate weight without falsely pushing a stable single-patient call
 * out of GREEN.
 *
 * @param {boolean} hasVulnerablePeople - Whether vulnerable individuals are involved.
 * @param {string[]} [vulnerableGroups=[]] - Specific groups (pregnant, child, elderly, trapped).
 * @returns {number} Score contribution.
 */
function scoreVulnerability(hasVulnerablePeople, vulnerableGroups = []) {
  const groups = Array.isArray(vulnerableGroups) ? vulnerableGroups : [];
  if (!hasVulnerablePeople && groups.length === 0) {
    return 0;
  }

  let score = 6;
  if (groups.includes('trapped')) {
    // Trapped victims (e.g., collapsed floor or burning building) face imminent threat.
    score += 14;
  }
  if (groups.length > 1) {
    score += Math.min(4, (groups.length - 1) * 2);
  }
  return score;
}

/**
 * Map a numeric triage score to one of the four colour-coded levels.
 *
 * @param {number} score - Computed triage score.
 * @returns {'red'|'orange'|'yellow'|'green'} Base triage level before waiting escalation.
 */
function scoreToTriageLevel(score) {
  if (score >= 75) return 'red';
  if (score >= 50) return 'orange';
  if (score >= 28) return 'yellow';
  return 'green';
}

/**
 * Automatically escalate a triage level by one tier when an unresolved
 * incident has waited longer than the allowed threshold.
 *
 * @param {'red'|'orange'|'yellow'|'green'} currentLevel - Current triage level.
 * @param {number} waitingMinutes - Elapsed minutes since incident report.
 * @param {number} [thresholdMinutes=10] - Minutes before automatic 1-level escalation.
 * @param {string} [status='Reported'] - Current incident status.
 * @returns {{ level: 'red'|'orange'|'yellow'|'green', escalated: boolean }} Escalation result.
 */
function applyWaitingTimeEscalation(
  currentLevel,
  waitingMinutes,
  thresholdMinutes = 10,
  status = 'Reported'
) {
  // Never escalate already-resolved incidents or invalid levels.
  if (status === 'Resolved' || !TRIAGE_LEVELS.includes(currentLevel)) {
    return { level: currentLevel, escalated: false };
  }

  const waited = Math.max(0, Number(waitingMinutes) || 0);
  const threshold = Math.max(1, Number(thresholdMinutes) || 10);

  if (waited < threshold || currentLevel === 'red') {
    return { level: currentLevel, escalated: false };
  }

  // Requirement: waiting too long automatically escalates an incident one level.
  const idx = ESCALATION_ORDER.indexOf(currentLevel);
  const nextLevel = ESCALATION_ORDER[Math.min(ESCALATION_ORDER.length - 1, idx + 1)];
  return {
    level: nextLevel,
    escalated: nextLevel !== currentLevel,
  };
}

/**
 * Pure triage calculation function. Evaluates incident severity from type,
 * people affected, spread potential, vulnerable populations, severity rating,
 * and waiting time.
 *
 * @param {object} input - Incident attributes to score.
 * @param {string} input.type - Incident type from INCIDENT_TYPES.
 * @param {number} [input.peopleAffected=1] - Estimated count of affected people.
 * @param {boolean} [input.canSpread=false] - Whether the hazard can actively expand.
 * @param {boolean} [input.hasVulnerablePeople=false] - Presence of vulnerable individuals.
 * @param {string[]} [input.vulnerableGroups=[]] - Vulnerable categories involved.
 * @param {'low'|'moderate'|'high'|'critical'} [input.severity='moderate'] - Reporter severity estimate.
 * @param {number} [input.waitingMinutes=0] - Minutes elapsed since report creation.
 * @param {number} [input.escalationThresholdMinutes=10] - Threshold for 1-level waiting escalation.
 * @param {string} [input.status='Reported'] - Current workflow status.
 * @returns {{
 *   score: number,
 *   baseLevel: 'red'|'orange'|'yellow'|'green',
 *   triageLevel: 'red'|'orange'|'yellow'|'green',
 *   escalatedByWaiting: boolean,
 *   breakdown: object
 * }} Detailed triage assessment.
 */
function evaluateTriage(input) {
  const {
    type,
    peopleAffected = 1,
    canSpread = false,
    hasVulnerablePeople = false,
    vulnerableGroups = [],
    severity = 'moderate',
    waitingMinutes = 0,
    escalationThresholdMinutes = 10,
    status = 'Reported',
  } = input || {};

  const typeScore = TYPE_BASE_SCORES[type] ?? 20;
  const peopleScore = scorePeopleAffected(peopleAffected);
  const spreadScore = canSpread ? 18 : 0;
  const vulnerableScore = scoreVulnerability(hasVulnerablePeople, vulnerableGroups);
  const severityScore = SEVERITY_SCORES[severity] ?? SEVERITY_SCORES.moderate;

  const rawScore =
    typeScore + peopleScore + spreadScore + vulnerableScore + severityScore;

  // Mass-casualty or major structural disasters guarantee at least RED/ORANGE readiness.
  let baseLevel = scoreToTriageLevel(rawScore);
  const count = Math.max(1, Number(peopleAffected) || 1);
  if (
    count >= 15 &&
    ['fire', 'explosion', 'collapse', 'natural_disaster'].includes(type)
  ) {
    baseLevel = 'red';
  }

  const { level: triageLevel, escalated } = applyWaitingTimeEscalation(
    baseLevel,
    waitingMinutes,
    escalationThresholdMinutes,
    status
  );

  return {
    score: rawScore,
    baseLevel,
    triageLevel,
    escalatedByWaiting: escalated,
    breakdown: {
      typeScore,
      peopleScore,
      spreadScore,
      vulnerableScore,
      severityScore,
      waitingMinutes: Math.max(0, Number(waitingMinutes) || 0),
    },
  };
}

module.exports = {
  evaluateTriage,
  applyWaitingTimeEscalation,
  scoreToTriageLevel,
  scorePeopleAffected,
  scoreVulnerability,
};

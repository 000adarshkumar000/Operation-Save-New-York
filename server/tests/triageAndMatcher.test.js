/**
 * @file server/tests/triageAndMatcher.test.js
 * @description Unit tests verifying pure triage scoring, waiting-time escalation,
 * and team-matching logic using Node's built-in test runner.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  evaluateTriage,
  applyWaitingTimeEscalation,
} = require('../services/triageEngine');
const { matchTeams } = require('../services/teamMatcher');

test('Demo scenario A: single pregnant woman needing medical transport scores GREEN', () => {
  const result = evaluateTriage({
    type: 'medical',
    peopleAffected: 1,
    canSpread: false,
    hasVulnerablePeople: true,
    vulnerableGroups: ['pregnant'],
    severity: 'low',
    waitingMinutes: 0,
  });

  assert.equal(result.triageLevel, 'green');
  assert.equal(result.baseLevel, 'green');
  assert.equal(result.escalatedByWaiting, false);

  const match = matchTeams({
    type: 'medical',
    triageLevel: result.triageLevel,
    peopleAffected: 1,
    hasVulnerablePeople: true,
    vulnerableGroups: ['pregnant'],
  });

  assert.deepEqual(match.suggestedTeamTypes, ['Ambulance/EMS']);
  assert.equal(match.recommendedUnitCount, 1);
});

test('Demo scenario B: building on fire with many people inside scores RED and suggests multi-team dispatch', () => {
  const result = evaluateTriage({
    type: 'fire',
    peopleAffected: 18,
    canSpread: true,
    hasVulnerablePeople: true,
    vulnerableGroups: ['trapped', 'elderly'],
    severity: 'critical',
    waitingMinutes: 0,
  });

  assert.equal(result.triageLevel, 'red');
  assert.ok(result.score >= 75);

  const match = matchTeams({
    type: 'fire',
    triageLevel: result.triageLevel,
    peopleAffected: 18,
    hasVulnerablePeople: true,
    vulnerableGroups: ['trapped', 'elderly'],
    canSpread: true,
  });

  assert.ok(match.suggestedTeamTypes.includes('Fire brigade'));
  assert.ok(match.suggestedTeamTypes.includes('Ambulance/EMS'));
  assert.ok(match.suggestedTeamTypes.includes('Paramedic unit'));
  assert.ok(match.suggestedTeamTypes.includes('Police/traffic control'));
  assert.ok(match.suggestedTeamTypes.includes('Search and rescue'));
});

test('Spreading gas leak with moderate casualties scores ORANGE', () => {
  const result = evaluateTriage({
    type: 'gas_leak',
    peopleAffected: 4,
    canSpread: true,
    hasVulnerablePeople: false,
    severity: 'moderate',
    waitingMinutes: 0,
  });

  assert.equal(result.triageLevel, 'orange');
});

test('Contained road accident with 3 affected scores YELLOW', () => {
  const result = evaluateTriage({
    type: 'road_accident',
    peopleAffected: 3,
    canSpread: false,
    hasVulnerablePeople: false,
    severity: 'moderate',
    waitingMinutes: 0,
  });

  assert.equal(result.triageLevel, 'yellow');
});

test('Waiting time automatically escalates an unresolved incident by one level', () => {
  const greenToYellow = applyWaitingTimeEscalation('green', 12, 10, 'Reported');
  assert.equal(greenToYellow.level, 'yellow');
  assert.equal(greenToYellow.escalated, true);

  const yellowToOrange = applyWaitingTimeEscalation('yellow', 15, 10, 'Reported');
  assert.equal(yellowToOrange.level, 'orange');
  assert.equal(yellowToOrange.escalated, true);

  const orangeToRed = applyWaitingTimeEscalation('orange', 15, 10, 'Dispatched');
  assert.equal(orangeToRed.level, 'red');
  assert.equal(orangeToRed.escalated, true);

  // Red cannot escalate further, and Resolved incidents must never escalate.
  const redStaysRed = applyWaitingTimeEscalation('red', 30, 10, 'Reported');
  assert.equal(redStaysRed.level, 'red');
  assert.equal(redStaysRed.escalated, false);

  const resolvedNeverEscalates = applyWaitingTimeEscalation('green', 60, 10, 'Resolved');
  assert.equal(resolvedNeverEscalates.level, 'green');
  assert.equal(resolvedNeverEscalates.escalated, false);
});

test('Team matcher returns required teams for collapse, explosion, and natural_disaster', () => {
  const collapse = matchTeams({ type: 'collapse', triageLevel: 'orange' });
  for (const required of ['Search and rescue', 'Ambulance/EMS', 'Paramedic unit', 'Utility crew']) {
    assert.ok(collapse.suggestedTeamTypes.includes(required));
  }

  const explosion = matchTeams({ type: 'explosion', triageLevel: 'red', peopleAffected: 10 });
  for (const required of ['Fire brigade', 'Hazmat', 'Police/traffic control', 'Ambulance/EMS']) {
    assert.ok(explosion.suggestedTeamTypes.includes(required));
  }

  const disaster = matchTeams({ type: 'natural_disaster', triageLevel: 'red', peopleAffected: 30 });
  for (const required of [
    'Disaster response team',
    'Search and rescue',
    'Ambulance/EMS',
    'Police/traffic control',
    'Utility crew',
  ]) {
    assert.ok(disaster.suggestedTeamTypes.includes(required));
  }
});

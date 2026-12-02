/**
 * @file server/tests/e2eStage1.test.js
 * @description End-to-end API integration test verifying the complete Stage 1
 * hackathon demo flow against Express + MongoDB: RBAC isolation, Green
 * pregnancy report, Red building fire report, double-booking prevention,
 * responder resolution, and automatic team release.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase, DEMO_PASSWORD } = require('../seed/seedData');

let server;
let baseUrl;

/**
 * Helper to perform JSON HTTP requests against the test server.
 *
 * @param {string} path - API path starting with /api.
 * @param {object} [options] - Fetch options + optional token.
 * @returns {Promise<{ status: number, data: any }>} Parsed response.
 */
async function apiCall(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await connectDB();
  await seedDatabase({ force: true });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
});

test('Full Stage 1 demo flow: report, triage, RBAC, assign, double-booking guard, resolve & free teams', async () => {
  // 1. Authenticate Reporter, Coordinator, and Fire Responder.
  const repLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'reporter@ny.gov', password: DEMO_PASSWORD },
  });
  assert.equal(repLogin.status, 200);
  const repToken = repLogin.data.token;

  const coordLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'coordinator@ny.gov', password: DEMO_PASSWORD },
  });
  assert.equal(coordLogin.status, 200);
  const coordToken = coordLogin.data.token;

  const fireLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'responder.fire@ny.gov', password: DEMO_PASSWORD },
  });
  assert.equal(fireLogin.status, 200);
  const fireToken = fireLogin.data.token;
  const fireTeamId = fireLogin.data.user.teamId._id;

  // 2. Citizen reports (a) pregnant woman needing transport -> GREEN + Ambulance/EMS.
  const pregRes = await apiCall('/api/incidents', {
    method: 'POST',
    token: repToken,
    body: {
      type: 'medical',
      description: 'Pregnant woman needing priority hospital transport.',
      location: { address: '425 W 59th St', area: 'Manhattan' },
      peopleAffected: 1,
      hasVulnerablePeople: true,
      vulnerableGroups: ['pregnant'],
      canSpread: false,
      severity: 'low',
    },
  });
  assert.equal(pregRes.status, 201);
  assert.equal(pregRes.data.incident.triageLevel, 'green');
  assert.deepEqual(pregRes.data.incident.suggestedTeamTypes, ['Ambulance/EMS']);

  // 3. Citizen reports (b) building on fire with many people -> RED + multi-team.
  const fireIncRes = await apiCall('/api/incidents', {
    method: 'POST',
    token: repToken,
    body: {
      type: 'fire',
      description: 'Tenement building fire with 20 people trapped inside.',
      location: { address: '188 Rivington St', area: 'Manhattan' },
      peopleAffected: 20,
      hasVulnerablePeople: true,
      vulnerableGroups: ['trapped'],
      canSpread: true,
      severity: 'critical',
    },
  });
  assert.equal(fireIncRes.status, 201);
  const fireIncident = fireIncRes.data.incident;
  assert.equal(fireIncident.triageLevel, 'red');
  for (const needed of [
    'Fire brigade',
    'Ambulance/EMS',
    'Paramedic unit',
    'Police/traffic control',
    'Search and rescue',
  ]) {
    assert.ok(fireIncident.suggestedTeamTypes.includes(needed));
  }

  // 4. Enforce RBAC: Reporter cannot override triage or view teams list.
  const forbiddenOverride = await apiCall(
    `/api/incidents/${fireIncident._id}/triage`,
    {
      method: 'PATCH',
      token: repToken,
      body: { triageLevel: 'green' },
    }
  );
  assert.equal(forbiddenOverride.status, 403);

  // Responder cannot see unassigned incident yet.
  const responderPre = await apiCall(`/api/incidents/${fireIncident._id}`, {
    token: fireToken,
  });
  assert.equal(responderPre.status, 403);

  // 5. Coordinator assigns free Fire & EMS teams to the RED fire incident.
  const teamsRes = await apiCall('/api/teams?status=free', { token: coordToken });
  assert.equal(teamsRes.status, 200);
  const emsTeam = teamsRes.data.teams.find((t) => t.type === 'Ambulance/EMS');
  assert.ok(emsTeam);

  const assignRes = await apiCall(`/api/incidents/${fireIncident._id}/assign`, {
    method: 'POST',
    token: coordToken,
    body: { teamIds: [fireTeamId, emsTeam._id] },
  });
  assert.equal(assignRes.status, 200);
  assert.equal(assignRes.data.incident.status, 'Dispatched');
  assert.equal(assignRes.data.incident.assignedTeams.length, 2);

  // 6. Double-booking prevention: assigning the same busy fireTeamId to the pregnancy case fails with 409.
  const doubleBookRes = await apiCall(
    `/api/incidents/${pregRes.data.incident._id}/assign`,
    {
      method: 'POST',
      token: coordToken,
      body: { teamIds: [fireTeamId] },
    }
  );
  assert.equal(doubleBookRes.status, 409);

  // 7. Responder now sees the assigned incident and updates status to In Progress -> Resolved.
  const responderQueue = await apiCall('/api/incidents', { token: fireToken });
  assert.equal(responderQueue.status, 200);
  assert.ok(responderQueue.data.incidents.some((i) => i._id === fireIncident._id));

  const inProgRes = await apiCall(`/api/incidents/${fireIncident._id}/status`, {
    method: 'PATCH',
    token: fireToken,
    body: { status: 'In Progress', note: 'Firefighters advancing hose line.' },
  });
  assert.equal(inProgRes.status, 200);
  assert.equal(inProgRes.data.incident.status, 'In Progress');

  const resolveRes = await apiCall(`/api/incidents/${fireIncident._id}/status`, {
    method: 'PATCH',
    token: fireToken,
    body: { status: 'Resolved', note: 'Fire extinguished, all residents safe.' },
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.data.incident.status, 'Resolved');
  assert.ok(resolveRes.data.incident.resolvedAt);

  // 8. Verify teams are automatically marked FREE again after resolution.
  const teamsAfter = await apiCall('/api/teams', { token: coordToken });
  const freedFire = teamsAfter.data.teams.find((t) => t._id === fireTeamId);
  const freedEms = teamsAfter.data.teams.find((t) => t._id === emsTeam._id);
  assert.equal(freedFire.status, 'free');
  assert.equal(freedFire.currentIncidentId, null);
  assert.equal(freedEms.status, 'free');
  assert.equal(freedEms.currentIncidentId, null);
});

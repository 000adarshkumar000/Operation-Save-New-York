/**
 * @file server/tests/stage2.test.js
 * @description Integration tests for Stage 2 features: duplicate incident
 * detection (nearby coordinates and address similarity) and coordinator-only
 * analytics + predictive hotspot metrics.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase, DEMO_PASSWORD } = require('../seed/seedData');
const { haversineKm } = require('../services/duplicateDetector');

let server;
let baseUrl;

/**
 * Helper to issue JSON HTTP requests to the test Express instance.
 *
 * @param {string} path - API path.
 * @param {object} [options] - Request method, token, and body.
 * @returns {Promise<{ status: number, data: any }>} HTTP status + parsed JSON.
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
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
});

test('Haversine helper calculates accurate short NYC distances', () => {
  const dist = haversineKm(40.7186, -73.9879, 40.7201, -73.9862);
  assert.ok(dist > 0.1 && dist < 0.35);
});

test('Duplicate detector flags nearby active incidents of the same type', async () => {
  const repLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'reporter@ny.gov', password: DEMO_PASSWORD },
  });
  const token = repLogin.data.token;

  // Seeded Delancey St building fire is at (40.7186, -73.9879) in Manhattan.
  const dupCheck = await apiCall('/api/incidents/check-duplicate', {
    method: 'POST',
    token,
    body: {
      type: 'fire',
      location: {
        address: '148 Delancey St, New York, NY',
        area: 'Manhattan',
        lat: 40.7189,
        lng: -73.9875,
      },
    },
  });

  assert.equal(dupCheck.status, 200);
  assert.equal(dupCheck.data.hasPotentialDuplicate, true);
  assert.ok(dupCheck.data.candidates.length >= 1);

  // Different type at same spot should NOT be flagged as duplicate.
  const nonDupCheck = await apiCall('/api/incidents/check-duplicate', {
    method: 'POST',
    token,
    body: {
      type: 'medical',
      location: {
        address: '148 Delancey St, New York, NY',
        area: 'Manhattan',
        lat: 40.7189,
        lng: -73.9875,
      },
    },
  });
  assert.equal(nonDupCheck.status, 200);
  assert.equal(nonDupCheck.data.hasPotentialDuplicate, false);
});

test('Analytics endpoint is coordinator-only and returns triage, response times, and predictive hotspots', async () => {
  const repLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'reporter@ny.gov', password: DEMO_PASSWORD },
  });
  const forbidden = await apiCall('/api/analytics', {
    token: repLogin.data.token,
  });
  assert.equal(forbidden.status, 403);

  const coordLogin = await apiCall('/api/auth/login', {
    method: 'POST',
    body: { email: 'coordinator@ny.gov', password: DEMO_PASSWORD },
  });
  const res = await apiCall('/api/analytics', {
    token: coordLogin.data.token,
  });

  assert.equal(res.status, 200);
  const { analytics } = res.data;
  assert.ok(analytics.totals.incidents >= 5);
  assert.ok(analytics.byTriageLevel.red >= 1);
  assert.ok(analytics.byTriageLevel.green >= 1);
  assert.ok(Array.isArray(analytics.hotspots));
  assert.ok(Array.isArray(analytics.predictiveHotspots));
  assert.ok(analytics.predictiveHotspots[0].riskScore > 0);
});

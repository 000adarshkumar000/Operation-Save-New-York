/**
 * @file server/controllers/analyticsController.js
 * @description Coordinator analytics controller computing triage distributions,
 * incident type breakdowns, dispatch/resolution response times, borough
 * hotspots, time trends, and predictive hotspot risk rankings.
 */

const Incident = require('../models/Incident');
const Team = require('../models/Team');
const asyncHandler = require('../utils/asyncHandler');
const {
  INCIDENT_TYPES,
  TRIAGE_LEVELS,
  TRIAGE_PRIORITY,
} = require('../utils/constants');

/**
 * Compute comprehensive emergency analytics and simple historical hotspot
 * predictions for NYC boroughs.
 *
 * @route GET /api/analytics
 * @param {import('express').Request} _req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const getAnalytics = asyncHandler(async (_req, res) => {
  const [incidents, teams] = await Promise.all([
    Incident.find({}).lean(),
    Team.find({}).lean(),
  ]);

  const byTriageLevel = Object.fromEntries(TRIAGE_LEVELS.map((l) => [l, 0]));
  const byType = Object.fromEntries(INCIDENT_TYPES.map((t) => [t, 0]));
  const areaStats = {};

  let dispatchSumMins = 0;
  let dispatchCount = 0;
  let resolveSumMins = 0;
  let resolveCount = 0;

  const now = Date.now();
  const sixHourBuckets = Array.from({ length: 6 }, (_, i) => {
    const bucketDate = new Date(now - (5 - i) * 3600 * 1000);
    return {
      label: `${bucketDate.getHours().toString().padStart(2, '0')}:00`,
      startMs: bucketDate.getTime() - 3600 * 1000,
      endMs: bucketDate.getTime(),
      count: 0,
    };
  });

  for (const inc of incidents) {
    if (byTriageLevel[inc.triageLevel] !== undefined) {
      byTriageLevel[inc.triageLevel] += 1;
    }
    if (byType[inc.type] !== undefined) {
      byType[inc.type] += 1;
    }

    const area = inc.location?.area || 'Manhattan';
    if (!areaStats[area]) {
      areaStats[area] = {
        area,
        total: 0,
        active: 0,
        weightedRisk: 0,
        typeCounts: {},
      };
    }

    areaStats[area].total += 1;
    if (inc.status !== 'Resolved') {
      areaStats[area].active += 1;
    }

    // Weight recent and high-triage historical incidents higher for hotspot prediction.
    const ageHours = Math.max(0.1, (now - new Date(inc.createdAt).getTime()) / 3600000);
    const recencyWeight = 1 / (1 + ageHours / 12);
    const severityWeight = TRIAGE_PRIORITY[inc.triageLevel] || 1;
    areaStats[area].weightedRisk += severityWeight * recencyWeight;
    areaStats[area].typeCounts[inc.type] =
      (areaStats[area].typeCounts[inc.type] || 0) + 1;

    // Response timing metrics
    const createdMs = new Date(inc.createdAt).getTime();
    const dispatchedEntry = (inc.statusHistory || []).find(
      (h) => h.status === 'Dispatched'
    );
    if (dispatchedEntry) {
      const diffMins = Math.max(
        0,
        (new Date(dispatchedEntry.timestamp).getTime() - createdMs) / 60000
      );
      dispatchSumMins += diffMins;
      dispatchCount += 1;
    }

    if (inc.resolvedAt) {
      const resMins = Math.max(
        0,
        (new Date(inc.resolvedAt).getTime() - createdMs) / 60000
      );
      resolveSumMins += resMins;
      resolveCount += 1;
    }

    for (const bucket of sixHourBuckets) {
      if (createdMs >= bucket.startMs && createdMs <= bucket.endMs) {
        bucket.count += 1;
      }
    }
  }

  const hotspots = Object.values(areaStats)
    .sort((a, b) => b.total - a.total)
    .map((h) => ({
      area: h.area,
      total: h.total,
      active: h.active,
    }));

  const predictiveHotspots = Object.values(areaStats)
    .map((h) => {
      const dominantType =
        Object.entries(h.typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
        'medical';
      const riskScore = Math.round(h.weightedRisk * 10);
      const predictedLevel =
        riskScore >= 40 ? 'High' : riskScore >= 20 ? 'Moderate' : 'Low';
      return {
        area: h.area,
        riskScore,
        predictedLevel,
        dominantType,
        historicalCount: h.total,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);

  res.json({
    success: true,
    analytics: {
      totals: {
        incidents: incidents.length,
        active: incidents.filter((i) => i.status !== 'Resolved').length,
        resolved: incidents.filter((i) => i.status === 'Resolved').length,
        freeTeams: teams.filter((t) => t.status === 'free').length,
        totalTeams: teams.length,
      },
      responseTimes: {
        avgDispatchMinutes:
          dispatchCount > 0 ? Number((dispatchSumMins / dispatchCount).toFixed(1)) : 0,
        avgResolutionMinutes:
          resolveCount > 0 ? Number((resolveSumMins / resolveCount).toFixed(1)) : 0,
      },
      byTriageLevel,
      byType,
      hotspots,
      predictiveHotspots,
      hourlyTrend: sixHourBuckets.map(({ label, count }) => ({ label, count })),
    },
  });
});

module.exports = { getAnalytics };

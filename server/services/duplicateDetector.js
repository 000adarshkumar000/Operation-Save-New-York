/**
 * @file server/services/duplicateDetector.js
 * @description Duplicate emergency report detector combining incident type
 * matching, short time-window filtering, Haversine coordinate distance, and
 * street-address similarity.
 */

const Incident = require('../models/Incident');

/**
 * Compute great-circle distance in kilometers between two lat/lng coordinates.
 *
 * @param {number} lat1 - Latitude of first point.
 * @param {number} lng1 - Longitude of first point.
 * @param {number} lat2 - Latitude of second point.
 * @param {number} lng2 - Longitude of second point.
 * @returns {number} Distance in kilometers.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Normalize an address string into lowercase alphanumeric tokens for overlap checks.
 *
 * @param {string} address - Street address or landmark string.
 * @returns {Set<string>} Meaningful address tokens.
 */
function tokenizeAddress(address) {
  const stopWords = new Set(['st', 'ave', 'blvd', 'rd', 'ny', 'new', 'york', 'street', 'avenue']);
  return new Set(
    String(address || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 2 && !stopWords.has(tok))
  );
}

/**
 * Compute token overlap ratio between two street addresses.
 *
 * @param {string} addrA - First address.
 * @param {string} addrB - Second address.
 * @returns {number} Overlap score between 0 and 1.
 */
function addressSimilarity(addrA, addrB) {
  const a = tokenizeAddress(addrA);
  const b = tokenizeAddress(addrB);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const tok of a) {
    if (b.has(tok)) shared += 1;
  }
  return shared / Math.min(a.size, b.size);
}

/**
 * Search recent active incidents for likely duplicates matching the same type,
 * nearby location, and recent reporting window.
 *
 * @param {object} candidate - Proposed incident payload.
 * @param {string} candidate.type - Incident type.
 * @param {object} candidate.location - Proposed location ({ address, area, lat, lng }).
 * @param {number} [windowMinutes=20] - Lookback time window in minutes.
 * @param {number} [radiusKm=0.8] - Proximity radius in km when coordinates exist.
 * @returns {Promise<Array<object>>} Matching duplicate candidate summaries.
 */
async function findPotentialDuplicates(
  candidate,
  windowMinutes = 20,
  radiusKm = 0.8
) {
  if (!candidate?.type || !candidate?.location?.address) {
    return [];
  }

  const cutoff = new Date(Date.now() - windowMinutes * 60000);
  const recentSameType = await Incident.find({
    type: candidate.type,
    status: { $ne: 'Resolved' },
    createdAt: { $gte: cutoff },
  })
    .select('type description location triageLevel status createdAt')
    .lean();

  const matches = [];
  const hasCoords =
    typeof candidate.location.lat === 'number' &&
    typeof candidate.location.lng === 'number';

  for (const existing of recentSameType) {
    const existingHasCoords =
      typeof existing.location?.lat === 'number' &&
      typeof existing.location?.lng === 'number';

    let distanceKm = null;
    let reason = '';

    if (hasCoords && existingHasCoords) {
      distanceKm = haversineKm(
        candidate.location.lat,
        candidate.location.lng,
        existing.location.lat,
        existing.location.lng
      );
      if (distanceKm <= radiusKm) {
        reason = `Within ${distanceKm.toFixed(2)} km of active ${candidate.type} report`;
      }
    }

    const sim = addressSimilarity(
      candidate.location.address,
      existing.location?.address
    );
    const sameArea =
      (candidate.location.area || '').toLowerCase() ===
      (existing.location?.area || '').toLowerCase();

    if (!reason && sameArea && sim >= 0.5) {
      reason = `Matching address in ${existing.location?.area}`;
    }

    if (reason) {
      matches.push({
        _id: existing._id,
        type: existing.type,
        description: existing.description,
        location: existing.location,
        triageLevel: existing.triageLevel,
        status: existing.status,
        createdAt: existing.createdAt,
        distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(2)) : null,
        reason,
      });
    }
  }

  return matches;
}

module.exports = {
  findPotentialDuplicates,
  haversineKm,
  addressSimilarity,
};

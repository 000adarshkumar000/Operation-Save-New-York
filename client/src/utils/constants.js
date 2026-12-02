/**
 * @file client/src/utils/constants.js
 * @description Shared UI constants, accessible triage metadata (colours, labels,
 * icons), NYC area presets, and demo account definitions.
 */

export const INCIDENT_TYPES = [
  { value: 'medical', label: 'Medical Emergency' },
  { value: 'fire', label: 'Fire / Structure Blaze' },
  { value: 'explosion', label: 'Explosion / Blast' },
  { value: 'collapse', label: 'Building / Structural Collapse' },
  { value: 'road_accident', label: 'Road / Traffic Accident' },
  { value: 'gas_leak', label: 'Gas / Chemical Leak' },
  { value: 'natural_disaster', label: 'Natural Disaster (Flood / Storm)' },
];

export const NYC_BOROUGHS = [
  { name: 'Manhattan', lat: 40.758, lng: -73.9855 },
  { name: 'Brooklyn', lat: 40.6782, lng: -73.9442 },
  { name: 'Queens', lat: 40.7282, lng: -73.7949 },
  { name: 'Bronx', lat: 40.8448, lng: -73.8648 },
  { name: 'Staten Island', lat: 40.5795, lng: -74.1502 },
];

export const VULNERABLE_GROUP_OPTIONS = [
  { value: 'pregnant', label: 'Pregnant Woman' },
  { value: 'child', label: 'Child / Infant' },
  { value: 'elderly', label: 'Elderly Person' },
  { value: 'trapped', label: 'Trapped Inside' },
];

export const SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low — Stable / Non-life-threatening' },
  { value: 'moderate', label: 'Moderate — Urgent attention needed' },
  { value: 'high', label: 'High — Severe hazard or injuries' },
  { value: 'critical', label: 'Critical — Mass casualty / life-threatening' },
];

export const INCIDENT_STATUSES = ['Reported', 'Dispatched', 'In Progress', 'Resolved'];

export const TRIAGE_META = {
  red: {
    label: 'RED — CRITICAL',
    shortLabel: 'RED',
    description: 'Mass-casualty or city-scale emergency',
    badgeClass: 'bg-red-500/20 text-red-200 border-red-500/70',
    borderClass: 'border-l-4 border-l-red-500',
    dotClass: 'bg-red-500',
  },
  orange: {
    label: 'ORANGE — SERIOUS',
    shortLabel: 'ORANGE',
    description: 'Serious and potentially spreading',
    badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-500/70',
    borderClass: 'border-l-4 border-l-orange-500',
    dotClass: 'bg-orange-500',
  },
  yellow: {
    label: 'YELLOW — URGENT',
    shortLabel: 'YELLOW',
    description: 'Urgent but contained',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/70',
    borderClass: 'border-l-4 border-l-yellow-400',
    dotClass: 'bg-yellow-400',
  },
  green: {
    label: 'GREEN — STABLE',
    shortLabel: 'GREEN',
    description: 'Individual and stable',
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/70',
    borderClass: 'border-l-4 border-l-emerald-500',
    dotClass: 'bg-emerald-500',
  },
};

export const STATUS_META = {
  Reported: 'bg-slate-800 text-slate-200 border-slate-600',
  Dispatched: 'bg-sky-500/15 text-sky-200 border-sky-500/50',
  'In Progress': 'bg-orange-500/15 text-orange-200 border-orange-500/50',
  Resolved: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/50',
};

export const DEMO_ACCOUNTS = [
  {
    label: 'Coordinator',
    email: 'coordinator@ny.gov',
    password: 'Password123!',
    roleHint: 'Full command board & dispatch',
  },
  {
    label: 'Reporter',
    email: 'reporter@ny.gov',
    password: 'Password123!',
    roleHint: 'Submit & track own incidents',
  },
  {
    label: 'Responder (Fire)',
    email: 'responder.fire@ny.gov',
    password: 'Password123!',
    roleHint: 'Engine 14 - Midtown Fire',
  },
  {
    label: 'Responder (EMS)',
    email: 'responder.ems@ny.gov',
    password: 'Password123!',
    roleHint: 'EMS Unit 101 - Bellevue',
  },
];

/**
 * Format an incident type slug into a clean human-readable label.
 *
 * @param {string} type - Raw incident type enum value.
 * @returns {string} Display label.
 */
export function formatIncidentType(type) {
  const match = INCIDENT_TYPES.find((t) => t.value === type);
  return match ? match.label : String(type || '').replace(/_/g, ' ');
}

/**
 * Format elapsed waiting time into a compact readable string.
 *
 * @param {string|Date} createdAt - Creation timestamp.
 * @returns {string} Formatted duration such as "4m" or "1h 12m".
 */
export function formatWaitDuration(createdAt) {
  const mins = Math.max(
    0,
    Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000)
  );
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

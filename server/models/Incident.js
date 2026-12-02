/**
 * @file server/models/Incident.js
 * @description Mongoose schema for emergency incidents, storing triage scores,
 * coordinator overrides, assigned response teams, and timestamped status history.
 */

const mongoose = require('mongoose');
const {
  INCIDENT_TYPES,
  TRIAGE_LEVELS,
  INCIDENT_STATUSES,
  VULNERABLE_GROUPS,
  SEVERITY_LEVELS,
  TEAM_TYPES,
} = require('../utils/constants');

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByName: {
      type: String,
      default: 'System',
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: INCIDENT_TYPES,
      required: [true, 'Incident type is required'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    location: {
      address: {
        type: String,
        required: [true, 'Location address is required'],
        trim: true,
      },
      area: {
        type: String,
        trim: true,
        default: 'Manhattan',
        index: true,
      },
      lat: {
        type: Number,
        default: null,
      },
      lng: {
        type: Number,
        default: null,
      },
    },
    peopleAffected: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    hasVulnerablePeople: {
      type: Boolean,
      default: false,
    },
    vulnerableGroups: {
      type: [String],
      enum: VULNERABLE_GROUPS,
      default: [],
    },
    canSpread: {
      type: Boolean,
      default: false,
    },
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      default: 'moderate',
    },
    triageScore: {
      type: Number,
      default: 0,
    },
    suggestedTriageLevel: {
      type: String,
      enum: TRIAGE_LEVELS,
      default: 'yellow',
    },
    triageLevel: {
      type: String,
      enum: TRIAGE_LEVELS,
      required: true,
      index: true,
    },
    triageOverridden: {
      type: Boolean,
      default: false,
    },
    suggestedTeamTypes: {
      type: [String],
      enum: TEAM_TYPES,
      default: [],
    },
    // Tracks whether a coordinator has acknowledged a RED emergency alarm.
    redAlertAcknowledged: {
      type: Boolean,
      default: false,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Reported',
      index: true,
    },
    assignedTeams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team',
      },
    ],
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('Incident', incidentSchema);

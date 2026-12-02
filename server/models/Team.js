/**
 * @file server/models/Team.js
 * @description Mongoose schema for emergency response teams across New York City.
 * Tracks availability status (free | busy) and current assigned incident to
 * enforce strict double-booking prevention.
 */

const mongoose = require('mongoose');
const { TEAM_TYPES, TEAM_STATUSES } = require('../utils/constants');

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: TEAM_TYPES,
      required: [true, 'Team type is required'],
    },
    status: {
      type: String,
      enum: Object.values(TEAM_STATUSES),
      default: TEAM_STATUSES.FREE,
      index: true,
    },
    currentIncidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
    },
    stationArea: {
      type: String,
      trim: true,
      default: 'Manhattan',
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

module.exports = mongoose.model('Team', teamSchema);

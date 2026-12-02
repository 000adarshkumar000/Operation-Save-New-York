/**
 * @file server/routes/incidentRoutes.js
 * @description Protected incident management routes with strict express-validator
 * input validation and role-based middleware guards.
 */

const express = require('express');
const { body, param } = require('express-validator');
const {
  createIncident,
  checkDuplicateIncident,
  getIncidents,
  getIncidentById,
  overrideTriage,
  acknowledgeRedAlert,
  assignTeams,
  updateIncidentStatus,
} = require('../controllers/incidentController');
const { protect, authorizeRoles } = require('../middleware/auth');
const handleValidation = require('../middleware/validate');
const {
  ROLES,
  INCIDENT_TYPES,
  TRIAGE_LEVELS,
  INCIDENT_STATUSES,
  SEVERITY_LEVELS,
  VULNERABLE_GROUPS,
} = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/', getIncidents);

router.post(
  '/check-duplicate',
  authorizeRoles(ROLES.REPORTER, ROLES.COORDINATOR),
  [
    body('type').isIn(INCIDENT_TYPES).withMessage('Valid incident type required.'),
    body('location.address').trim().notEmpty().withMessage('Address required.'),
    handleValidation,
  ],
  checkDuplicateIncident
);

router.post(
  '/',
  authorizeRoles(ROLES.REPORTER, ROLES.COORDINATOR),
  [
    body('type')
      .isIn(INCIDENT_TYPES)
      .withMessage(`Incident type must be one of: ${INCIDENT_TYPES.join(', ')}`),
    body('description')
      .trim()
      .isLength({ min: 5, max: 2000 })
      .withMessage('Description must be between 5 and 2000 characters.'),
    body('location.address')
      .trim()
      .notEmpty()
      .withMessage('Location street address or landmark is required.'),
    body('location.area')
      .optional()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Area/borough must be between 2 and 80 characters.'),
    body('location.lat')
      .optional({ nullable: true, checkFalsy: true })
      .isFloat({ min: -90, max: 90 })
      .withMessage('Latitude must be a valid coordinate.'),
    body('location.lng')
      .optional({ nullable: true, checkFalsy: true })
      .isFloat({ min: -180, max: 180 })
      .withMessage('Longitude must be a valid coordinate.'),
    body('peopleAffected')
      .isInt({ min: 1, max: 100000 })
      .withMessage('People affected must be at least 1.'),
    body('hasVulnerablePeople').optional().isBoolean(),
    body('vulnerableGroups')
      .optional()
      .isArray()
      .custom((arr) => arr.every((item) => VULNERABLE_GROUPS.includes(item)))
      .withMessage('Invalid vulnerable group value.'),
    body('canSpread').optional().isBoolean(),
    body('severity')
      .optional()
      .isIn(SEVERITY_LEVELS)
      .withMessage('Severity must be low, moderate, high, or critical.'),
    handleValidation,
  ],
  createIncident
);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid incident ID.'), handleValidation],
  getIncidentById
);

router.patch(
  '/:id/triage',
  authorizeRoles(ROLES.COORDINATOR),
  [
    param('id').isMongoId().withMessage('Invalid incident ID.'),
    body('triageLevel')
      .isIn(TRIAGE_LEVELS)
      .withMessage('Triage level must be red, orange, yellow, or green.'),
    body('note').optional().isString().isLength({ max: 300 }),
    handleValidation,
  ],
  overrideTriage
);

router.patch(
  '/:id/acknowledge',
  authorizeRoles(ROLES.COORDINATOR),
  [param('id').isMongoId().withMessage('Invalid incident ID.'), handleValidation],
  acknowledgeRedAlert
);

router.post(
  '/:id/assign',
  authorizeRoles(ROLES.COORDINATOR),
  [
    param('id').isMongoId().withMessage('Invalid incident ID.'),
    body('teamIds')
      .isArray({ min: 1 })
      .withMessage('Select at least one response team to dispatch.'),
    body('teamIds.*').isMongoId().withMessage('Invalid team ID in selection.'),
    handleValidation,
  ],
  assignTeams
);

router.patch(
  '/:id/status',
  authorizeRoles(ROLES.COORDINATOR, ROLES.RESPONDER),
  [
    param('id').isMongoId().withMessage('Invalid incident ID.'),
    body('status')
      .isIn(INCIDENT_STATUSES)
      .withMessage(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}`),
    body('note').optional().isString().isLength({ max: 300 }),
    handleValidation,
  ],
  updateIncidentStatus
);

module.exports = router;

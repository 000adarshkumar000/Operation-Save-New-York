/**
 * @file server/routes/analyticsRoutes.js
 * @description Coordinator-only analytics endpoint.
 */

const express = require('express');
const { getAnalytics } = require('../controllers/analyticsController');
const { protect, authorizeRoles } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.get('/', protect, authorizeRoles(ROLES.COORDINATOR), getAnalytics);

module.exports = router;

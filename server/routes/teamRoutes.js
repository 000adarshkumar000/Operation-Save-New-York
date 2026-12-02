/**
 * @file server/routes/teamRoutes.js
 * @description Protected API routes for viewing NYC response teams.
 */

const express = require('express');
const { getTeams } = require('../controllers/teamController');
const { protect, authorizeRoles } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.get(
  '/',
  protect,
  authorizeRoles(ROLES.COORDINATOR, ROLES.RESPONDER),
  getTeams
);

module.exports = router;

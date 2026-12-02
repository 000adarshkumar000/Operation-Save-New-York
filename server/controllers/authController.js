/**
 * @file server/controllers/authController.js
 * @description Authentication controller handling user registration, login
 * with bcrypt password verification, JWT issuance, and current-user lookup.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/env');
const { ROLES } = require('../utils/constants');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Generate a signed JWT token embedding the user's ID and role.
 *
 * @param {object} user - Mongoose User document.
 * @returns {string} Signed JWT token string.
 */
function signAuthToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

/**
 * Register a new reporter account. Public registration always creates a
 * 'reporter' account to prevent privilege escalation to coordinator/responder.
 *
 * @route POST /api/auth/register
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    role: ROLES.REPORTER,
  });

  const token = signAuthToken(user);

  res.status(201).json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

/**
 * Authenticate an existing user via email and password and issue a JWT.
 *
 * @route POST /api/auth/login
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase().trim() })
    .select('+passwordHash')
    .populate('teamId', 'name type status');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signAuthToken(user);

  res.json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

/**
 * Return the currently authenticated user's profile and team assignment.
 *
 * @route GET /api/auth/me
 * @param {import('express').Request} req - Express request object.
 * @param {import('express').Response} res - Express response object.
 * @returns {Promise<void>}
 */
const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toJSON(),
  });
});

module.exports = { register, login, getMe };

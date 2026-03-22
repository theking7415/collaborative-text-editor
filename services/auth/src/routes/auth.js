const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const authenticate = require('../middleware/authenticate');
const {
  registerValidation,
  loginValidation,
  validate
} = require('../middleware/validateRequest');

/**
 * Auth Routes
 * All routes are prefixed with /api/auth
 */

/**
 * POST /api/auth/register
 * Register a new user
 * Body: { email, password, name }
 */
router.post(
  '/register',
  registerValidation,
  validate,
  AuthController.register
);

/**
 * POST /api/auth/login
 * Login an existing user
 * Body: { email, password }
 */
router.post(
  '/login',
  loginValidation,
  validate,
  AuthController.login
);

/**
 * GET /api/auth/me
 * Get current user profile (protected route)
 * Headers: { Authorization: "Bearer <token>" }
 */
router.get(
  '/me',
  authenticate,
  AuthController.getMe
);

module.exports = router;

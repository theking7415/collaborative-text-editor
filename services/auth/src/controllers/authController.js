const jwt = require('jsonwebtoken');
const User = require('../models/user');

/**
 * Auth Controller
 * Handles authentication business logic
 */
class AuthController {
  /**
   * Register a new user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async register(req, res) {
    try {
      const { email, password, name } = req.body;

      // Check if user already exists
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({
          error: 'Email already registered'
        });
      }

      // Create new user
      const user = await User.create({ email, password, name });

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      // Return user and token
      res.status(201).json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          created_at: user.created_at
        },
        token
      });
    } catch (error) {
      console.error('Error in register:', error);

      // Handle specific database errors
      if (error.code === '23505') { // Unique constraint violation
        return res.status(409).json({
          error: 'Email already registered'
        });
      }

      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Login an existing user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async login(req, res) {
    try {
      const { email, password } = req.body;

      // Find user by email
      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({
          error: 'Invalid email or password'
        });
      }

      // Verify password
      const isValidPassword = await User.verifyPassword(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(401).json({
          error: 'Invalid email or password'
        });
      }

      // Update last login timestamp
      await User.updateLastLogin(user.id);

      // Generate JWT token
      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      );

      // Return user and token (exclude password_hash)
      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        },
        token
      });
    } catch (error) {
      console.error('Error in login:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get current user profile (protected route)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getMe(req, res) {
    try {
      // req.user is set by authenticate middleware
      const user = await User.findById(req.user.userId);

      if (!user) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
          created_at: user.created_at
        }
      });
    } catch (error) {
      console.error('Error in getMe:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }
}

module.exports = AuthController;

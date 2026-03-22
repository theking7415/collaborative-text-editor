const pool = require('../config/database');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

/**
 * User Model
 * Handles all database operations related to users
 */
class User {
  /**
   * Find a user by email
   * @param {string} email - User's email address
   * @returns {Promise<Object|null>} User object or null if not found
   */
  static async findByEmail(email) {
    try {
      const query = 'SELECT * FROM users WHERE email = $1';
      const result = await pool.query(query, [email]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in findByEmail:', error);
      throw error;
    }
  }

  /**
   * Find a user by ID
   * @param {string} id - User's UUID
   * @returns {Promise<Object|null>} User object or null if not found
   */
  static async findById(id) {
    try {
      const query = 'SELECT id, email, name, avatar, created_at, updated_at FROM users WHERE id = $1';
      const result = await pool.query(query, [id]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in findById:', error);
      throw error;
    }
  }

  /**
   * Create a new user
   * @param {Object} userData - User data
   * @param {string} userData.email - User's email
   * @param {string} userData.password - User's plain text password (will be hashed)
   * @param {string} userData.name - User's name
   * @returns {Promise<Object>} Created user object (without password_hash)
   */
  static async create({ email, password, name }) {
    try {
      // Hash the password
      const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

      const query = `
        INSERT INTO users (email, password_hash, name)
        VALUES ($1, $2, $3)
        RETURNING id, email, name, avatar, created_at, updated_at
      `;

      const result = await pool.query(query, [email, password_hash, name]);
      return result.rows[0];
    } catch (error) {
      console.error('Error in create:', error);
      throw error;
    }
  }

  /**
   * Verify a user's password
   * @param {string} plainPassword - Plain text password to verify
   * @param {string} hashedPassword - Hashed password from database
   * @returns {Promise<boolean>} True if password matches, false otherwise
   */
  static async verifyPassword(plainPassword, hashedPassword) {
    try {
      return await bcrypt.compare(plainPassword, hashedPassword);
    } catch (error) {
      console.error('Error in verifyPassword:', error);
      throw error;
    }
  }

  /**
   * Update user's last login timestamp
   * @param {string} id - User's UUID
   * @returns {Promise<void>}
   */
  static async updateLastLogin(id) {
    try {
      const query = 'UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = $1';
      await pool.query(query, [id]);
    } catch (error) {
      console.error('Error in updateLastLogin:', error);
      throw error;
    }
  }
}

module.exports = User;

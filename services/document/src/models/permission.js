const pool = require('../config/database');

/**
 * Permission Model
 * Handles document access control and permission management
 */
class Permission {
  /**
   * Check user's permission level for a document
   * @param {string} documentId - Document UUID
   * @param {string} userId - User UUID
   * @returns {Promise<string|null>} Permission level ('owner', 'editor', 'viewer') or null
   */
  static async check(documentId, userId) {
    try {
      const query = `
        SELECT access_level
        FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const result = await pool.query(query, [documentId, userId]);
      return result.rows[0]?.access_level || null;
    } catch (error) {
      console.error('Error in check:', error);
      throw error;
    }
  }

  /**
   * Grant permission to a user for a document
   * @param {string} documentId - Document UUID
   * @param {string} userId - User UUID
   * @param {string} accessLevel - 'editor' or 'viewer'
   * @returns {Promise<Object>} Created permission object
   */
  static async grant(documentId, userId, accessLevel) {
    try {
      const query = `
        INSERT INTO permissions (document_id, user_id, access_level)
        VALUES ($1, $2, $3)
        ON CONFLICT (document_id, user_id)
        DO UPDATE SET access_level = $3, granted_at = CURRENT_TIMESTAMP
        RETURNING id, document_id, user_id, access_level, granted_at
      `;
      const result = await pool.query(query, [documentId, userId, accessLevel]);
      return result.rows[0];
    } catch (error) {
      console.error('Error in grant:', error);
      throw error;
    }
  }

  /**
   * Get all permissions for a document with user details
   * @param {string} documentId - Document UUID
   * @returns {Promise<Array>} Array of permission objects with user info
   */
  static async list(documentId) {
    try {
      const query = `
        SELECT
          p.id, p.document_id, p.user_id, p.access_level, p.granted_at,
          u.email as user_email, u.name as user_name
        FROM permissions p
        INNER JOIN users u ON p.user_id = u.id
        WHERE p.document_id = $1
        ORDER BY p.access_level DESC, p.granted_at ASC
      `;
      const result = await pool.query(query, [documentId]);
      return result.rows;
    } catch (error) {
      console.error('Error in list:', error);
      throw error;
    }
  }

  /**
   * Revoke permission from a user
   * @param {string} documentId - Document UUID
   * @param {string} userId - User UUID
   * @returns {Promise<boolean>} True if revoked successfully
   */
  static async revoke(documentId, userId) {
    try {
      const query = `
        DELETE FROM permissions
        WHERE document_id = $1 AND user_id = $2 AND access_level != 'owner'
      `;
      const result = await pool.query(query, [documentId, userId]);
      return result.rowCount > 0;
    } catch (error) {
      console.error('Error in revoke:', error);
      throw error;
    }
  }

  /**
   * Check if user has at least the specified permission level
   * @param {string} documentId - Document UUID
   * @param {string} userId - User UUID
   * @param {string} requiredLevel - Required permission level
   * @returns {Promise<boolean>} True if user has required permission or higher
   */
  static async hasPermission(documentId, userId, requiredLevel) {
    try {
      const userLevel = await this.check(documentId, userId);
      if (!userLevel) return false;

      const levels = { viewer: 1, editor: 2, owner: 3 };
      return levels[userLevel] >= levels[requiredLevel];
    } catch (error) {
      console.error('Error in hasPermission:', error);
      throw error;
    }
  }
}

module.exports = Permission;

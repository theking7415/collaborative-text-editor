const pool = require('../config/database');

/**
 * Operation Model
 * Handles storage and retrieval of operations for Operational Transformation
 */
class Operation {
  /**
   * Store an operation in the database
   * @param {Object} operationData - Operation data
   * @param {string} operationData.document_id - Document UUID
   * @param {string} operationData.user_id - User UUID
   * @param {string} operationData.operation_type - 'insert' or 'delete'
   * @param {number} operationData.position - Position in document
   * @param {string} operationData.content - Content for insert operations
   * @param {number} operationData.version - Document version
   * @returns {Promise<Object>} Created operation object
   */
  static async create({ document_id, user_id, operation_type, position, content, version }) {
    try {
      const query = `
        INSERT INTO operations (document_id, user_id, operation_type, position, content, version)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, document_id, user_id, operation_type, position, content, version, timestamp
      `;
      const result = await pool.query(query, [
        document_id,
        user_id,
        operation_type,
        position,
        content || null,
        version
      ]);
      return result.rows[0];
    } catch (error) {
      console.error('Error in create operation:', error);
      throw error;
    }
  }

  /**
   * Get all operations for a document starting from a specific version
   * @param {string} documentId - Document UUID
   * @param {number} fromVersion - Starting version (exclusive)
   * @returns {Promise<Array>} Array of operations
   */
  static async getOperationsSince(documentId, fromVersion = -1) {
    try {
      const query = `
        SELECT id, document_id, user_id, operation_type, position, content, version, timestamp
        FROM operations
        WHERE document_id = $1 AND version > $2
        ORDER BY version ASC, timestamp ASC
      `;
      const result = await pool.query(query, [documentId, fromVersion]);
      return result.rows;
    } catch (error) {
      console.error('Error in getOperationsSince:', error);
      throw error;
    }
  }

  /**
   * Get operations for a document within a version range
   * @param {string} documentId - Document UUID
   * @param {number} fromVersion - Starting version (inclusive)
   * @param {number} toVersion - Ending version (inclusive)
   * @returns {Promise<Array>} Array of operations
   */
  static async getOperationsInRange(documentId, fromVersion, toVersion) {
    try {
      const query = `
        SELECT id, document_id, user_id, operation_type, position, content, version, timestamp
        FROM operations
        WHERE document_id = $1 AND version >= $2 AND version <= $3
        ORDER BY version ASC, timestamp ASC
      `;
      const result = await pool.query(query, [documentId, fromVersion, toVersion]);
      return result.rows;
    } catch (error) {
      console.error('Error in getOperationsInRange:', error);
      throw error;
    }
  }

  /**
   * Get the latest version number for a document
   * @param {string} documentId - Document UUID
   * @returns {Promise<number>} Latest version number
   */
  static async getLatestVersion(documentId) {
    try {
      const query = `
        SELECT COALESCE(MAX(version), -1) as latest_version
        FROM operations
        WHERE document_id = $1
      `;
      const result = await pool.query(query, [documentId]);
      return result.rows[0].latest_version;
    } catch (error) {
      console.error('Error in getLatestVersion:', error);
      throw error;
    }
  }

  /**
   * Delete old operations for a document (keep only recent ones)
   * @param {string} documentId - Document UUID
   * @param {number} keepCount - Number of recent operations to keep
   * @returns {Promise<number>} Number of deleted operations
   */
  static async cleanup(documentId, keepCount = 1000) {
    try {
      const query = `
        DELETE FROM operations
        WHERE document_id = $1
        AND version < (
          SELECT MAX(version) - $2
          FROM operations
          WHERE document_id = $1
        )
      `;
      const result = await pool.query(query, [documentId, keepCount]);
      return result.rowCount;
    } catch (error) {
      console.error('Error in cleanup:', error);
      throw error;
    }
  }
}

module.exports = Operation;

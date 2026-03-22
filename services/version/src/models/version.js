const pool = require('../config/database');

/**
 * Version Model
 * Handles version snapshots and history for documents
 */
class Version {
  /**
   * Create a new version snapshot
   * @param {Object} versionData - Version data
   * @param {string} versionData.document_id - Document UUID
   * @param {string} versionData.author_id - Author's user ID
   * @param {string} versionData.content - Document content at this version
   * @param {string} versionData.description - Description of changes (optional)
   * @returns {Promise<Object>} Created version object
   */
  static async create({ document_id, author_id, content, description }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Get the next version number
      const versionQuery = `
        SELECT COALESCE(MAX(version_number), 0) + 1 as next_version
        FROM versions
        WHERE document_id = $1
      `;
      const versionResult = await client.query(versionQuery, [document_id]);
      const version_number = versionResult.rows[0].next_version;

      // Create version
      const insertQuery = `
        INSERT INTO versions (document_id, version_number, content, author_id, description)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, document_id, version_number, content, author_id, description, created_at
      `;
      const result = await client.query(insertQuery, [
        document_id,
        version_number,
        content,
        author_id,
        description || null
      ]);

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error in create version:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get all versions for a document
   * @param {string} documentId - Document UUID
   * @param {number} limit - Maximum number of versions to return
   * @param {number} offset - Offset for pagination
   * @returns {Promise<Object>} Object with versions array and total count
   */
  static async findByDocument(documentId, limit = 20, offset = 0) {
    try {
      const query = `
        SELECT
          v.id, v.document_id, v.version_number, v.author_id, v.description, v.created_at,
          u.name as author_name, u.email as author_email,
          LENGTH(v.content) as content_size
        FROM versions v
        LEFT JOIN users u ON v.author_id = u.id
        WHERE v.document_id = $1
        ORDER BY v.version_number DESC
        LIMIT $2 OFFSET $3
      `;
      const result = await pool.query(query, [documentId, limit, offset]);

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM versions
        WHERE document_id = $1
      `;
      const countResult = await pool.query(countQuery, [documentId]);
      const total = parseInt(countResult.rows[0].total);

      return {
        versions: result.rows,
        total
      };
    } catch (error) {
      console.error('Error in findByDocument:', error);
      throw error;
    }
  }

  /**
   * Get a specific version by ID
   * @param {string} versionId - Version UUID
   * @returns {Promise<Object|null>} Version object with content or null
   */
  static async findById(versionId) {
    try {
      const query = `
        SELECT
          v.id, v.document_id, v.version_number, v.content, v.author_id,
          v.description, v.created_at,
          u.name as author_name, u.email as author_email
        FROM versions v
        LEFT JOIN users u ON v.author_id = u.id
        WHERE v.id = $1
      `;
      const result = await pool.query(query, [versionId]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in findById:', error);
      throw error;
    }
  }

  /**
   * Get a specific version by document ID and version number
   * @param {string} documentId - Document UUID
   * @param {number} versionNumber - Version number
   * @returns {Promise<Object|null>} Version object with content or null
   */
  static async findByNumber(documentId, versionNumber) {
    try {
      const query = `
        SELECT
          v.id, v.document_id, v.version_number, v.content, v.author_id,
          v.description, v.created_at,
          u.name as author_name, u.email as author_email
        FROM versions v
        LEFT JOIN users u ON v.author_id = u.id
        WHERE v.document_id = $1 AND v.version_number = $2
      `;
      const result = await pool.query(query, [documentId, versionNumber]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in findByNumber:', error);
      throw error;
    }
  }

  /**
   * Get the latest version for a document
   * @param {string} documentId - Document UUID
   * @returns {Promise<Object|null>} Latest version object or null
   */
  static async getLatest(documentId) {
    try {
      const query = `
        SELECT
          v.id, v.document_id, v.version_number, v.content, v.author_id,
          v.description, v.created_at,
          u.name as author_name, u.email as author_email
        FROM versions v
        LEFT JOIN users u ON v.author_id = u.id
        WHERE v.document_id = $1
        ORDER BY v.version_number DESC
        LIMIT 1
      `;
      const result = await pool.query(query, [documentId]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in getLatest:', error);
      throw error;
    }
  }

  /**
   * Delete old versions, keeping only the most recent ones
   * @param {string} documentId - Document UUID
   * @param {number} keepCount - Number of recent versions to keep (default: 20)
   * @returns {Promise<number>} Number of deleted versions
   */
  static async cleanup(documentId, keepCount = 20) {
    try {
      const query = `
        DELETE FROM versions
        WHERE document_id = $1
        AND version_number < (
          SELECT MAX(version_number) - $2
          FROM versions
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

  /**
   * Update version description
   * @param {string} versionId - Version UUID
   * @param {string} description - New description
   * @returns {Promise<Object>} Updated version object
   */
  static async updateDescription(versionId, description) {
    try {
      const query = `
        UPDATE versions
        SET description = $1
        WHERE id = $2
        RETURNING id, document_id, version_number, author_id, description, created_at
      `;
      const result = await pool.query(query, [description, versionId]);
      return result.rows[0];
    } catch (error) {
      console.error('Error in updateDescription:', error);
      throw error;
    }
  }
}

module.exports = Version;

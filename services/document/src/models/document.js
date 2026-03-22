const pool = require('../config/database');

/**
 * Document Model
 * Handles all database operations related to documents
 */
class Document {
  /**
   * Create a new document
   * @param {Object} documentData - Document data
   * @param {string} documentData.title - Document title
   * @param {string} documentData.content - Document content (optional)
   * @param {string} documentData.owner_id - Owner's user ID
   * @returns {Promise<Object>} Created document object
   */
  static async create({ title, content = '', owner_id }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create document
      const documentQuery = `
        INSERT INTO documents (title, content, owner_id, version)
        VALUES ($1, $2, $3, 0)
        RETURNING id, title, content, owner_id, version, created_at, updated_at
      `;
      const documentResult = await client.query(documentQuery, [title, content, owner_id]);
      const document = documentResult.rows[0];

      // Grant owner permission
      const permissionQuery = `
        INSERT INTO permissions (document_id, user_id, access_level)
        VALUES ($1, $2, 'owner')
      `;
      await client.query(permissionQuery, [document.id, owner_id]);

      await client.query('COMMIT');
      return document;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error in create:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Find document by ID
   * @param {string} id - Document UUID
   * @returns {Promise<Object|null>} Document object or null if not found
   */
  static async findById(id) {
    try {
      const query = `
        SELECT id, title, content, owner_id, version, created_at, updated_at
        FROM documents
        WHERE id = $1
      `;
      const result = await pool.query(query, [id]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error in findById:', error);
      throw error;
    }
  }

  /**
   * Find all documents accessible by a user
   * @param {string} userId - User's UUID
   * @param {number} limit - Number of documents per page
   * @param {number} offset - Offset for pagination
   * @returns {Promise<Object>} Object with documents array and total count
   */
  static async findByUser(userId, limit = 10, offset = 0) {
    try {
      // Get documents with user's permission level
      const query = `
        SELECT
          d.id, d.title, d.owner_id, d.version, d.created_at, d.updated_at,
          p.access_level,
          u.name as owner_name
        FROM documents d
        INNER JOIN permissions p ON d.id = p.document_id
        LEFT JOIN users u ON d.owner_id = u.id
        WHERE p.user_id = $1
        ORDER BY d.updated_at DESC
        LIMIT $2 OFFSET $3
      `;
      const result = await pool.query(query, [userId, limit, offset]);

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM permissions
        WHERE user_id = $1
      `;
      const countResult = await pool.query(countQuery, [userId]);
      const total = parseInt(countResult.rows[0].total);

      return {
        documents: result.rows,
        total
      };
    } catch (error) {
      console.error('Error in findByUser:', error);
      throw error;
    }
  }

  /**
   * Update document content and/or title
   * @param {string} id - Document UUID
   * @param {Object} updates - Fields to update
   * @param {string} updates.title - New title (optional)
   * @param {string} updates.content - New content (optional)
   * @returns {Promise<Object>} Updated document object
   */
  static async update(id, updates) {
    try {
      const fields = [];
      const values = [];
      let paramCount = 1;

      if (updates.title !== undefined) {
        fields.push(`title = $${paramCount}`);
        values.push(updates.title);
        paramCount++;
      }

      if (updates.content !== undefined) {
        fields.push(`content = $${paramCount}`);
        values.push(updates.content);
        paramCount++;
      }

      // Always increment version and update timestamp
      fields.push(`version = version + 1`);
      fields.push(`updated_at = CURRENT_TIMESTAMP`);

      values.push(id);

      const query = `
        UPDATE documents
        SET ${fields.join(', ')}
        WHERE id = $${paramCount}
        RETURNING id, title, content, owner_id, version, created_at, updated_at
      `;

      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error in update:', error);
      throw error;
    }
  }

  /**
   * Delete a document
   * @param {string} id - Document UUID
   * @returns {Promise<boolean>} True if deleted successfully
   */
  static async delete(id) {
    try {
      const query = 'DELETE FROM documents WHERE id = $1';
      const result = await pool.query(query, [id]);
      return result.rowCount > 0;
    } catch (error) {
      console.error('Error in delete:', error);
      throw error;
    }
  }
}

module.exports = Document;

const { applyOperation, transformAgainstList } = require('./transformer');
const Operation = require('../models/operation');
const pool = require('../config/database');

/**
 * OT Engine
 * Manages document state and applies Operational Transformation
 */
class OTEngine {
  constructor() {
    // In-memory cache: documentId -> { content, version, pendingOps }
    this.documentCache = new Map();
  }

  /**
   * Load document into memory or get from cache
   * @param {string} documentId - Document UUID
   * @returns {Promise<Object>} Document state { content, version }
   */
  async loadDocument(documentId) {
    // Check cache first
    if (this.documentCache.has(documentId)) {
      return this.documentCache.get(documentId);
    }

    // Load from database
    const query = 'SELECT content, version FROM documents WHERE id = $1';
    const result = await pool.query(query, [documentId]);

    if (result.rows.length === 0) {
      throw new Error('Document not found');
    }

    const doc = {
      content: result.rows[0].content || '',
      version: result.rows[0].version || 0,
      pendingOps: []
    };

    this.documentCache.set(documentId, doc);
    return doc;
  }

  /**
   * Apply an operation to a document
   * @param {string} documentId - Document UUID
   * @param {Object} operation - Operation to apply
   * @param {string} userId - User ID performing the operation
   * @returns {Promise<Object>} Result with transformed operation and new version
   */
  async applyOperation(documentId, operation, userId) {
    try {
      // Load document
      const doc = await this.loadDocument(documentId);

      // Transform operation against any pending operations
      const transformedOp = transformAgainstList(operation, doc.pendingOps);

      // Apply to document content (plain text only - formatting is handled by snapshots)
      doc.content = applyOperation(doc.content, transformedOp);

      // Increment version
      doc.version++;

      // Store operation in database
      await Operation.create({
        document_id: documentId,
        user_id: userId,
        operation_type: transformedOp.type,
        position: transformedOp.position,
        content: transformedOp.content || null,
        version: doc.version
      });

      // Update document version in database (but NOT content - that's handled by snapshots)
      await pool.query(
        'UPDATE documents SET version = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [doc.version, documentId]
      );

      // Clear pending ops (they've been applied)
      doc.pendingOps = [];

      return {
        success: true,
        operation: transformedOp,
        version: doc.version,
        content: doc.content
      };
    } catch (error) {
      console.error('Error in applyOperation:', error);
      throw error;
    }
  }

  /**
   * Get document content at current version
   * @param {string} documentId - Document UUID
   * @returns {Promise<Object>} Document state
   */
  async getDocument(documentId) {
    return await this.loadDocument(documentId);
  }

  /**
   * Add a pending operation (not yet applied)
   * @param {string} documentId - Document UUID
   * @param {Object} operation - Pending operation
   */
  async addPendingOperation(documentId, operation) {
    const doc = await this.loadDocument(documentId);
    doc.pendingOps.push(operation);
  }

  /**
   * Clear document from cache
   * @param {string} documentId - Document UUID
   */
  clearCache(documentId) {
    this.documentCache.delete(documentId);
  }

  /**
   * Get operations history for a document
   * @param {string} documentId - Document UUID
   * @param {number} fromVersion - Starting version (default: 0)
   * @param {number} limit - Maximum number of operations to return
   * @returns {Promise<Array>} Array of operations
   */
  async getHistory(documentId, fromVersion = 0, limit = 100) {
    try {
      const query = `
        SELECT
          o.id, o.operation_type, o.position, o.content, o.version, o.timestamp,
          u.name as user_name, u.email as user_email
        FROM operations o
        LEFT JOIN users u ON o.user_id = u.id
        WHERE o.document_id = $1 AND o.version >= $2
        ORDER BY o.version ASC, o.timestamp ASC
        LIMIT $3
      `;
      const result = await pool.query(query, [documentId, fromVersion, limit]);
      return result.rows;
    } catch (error) {
      console.error('Error in getHistory:', error);
      throw error;
    }
  }

  /**
   * Rebuild document content from operations (for recovery)
   * @param {string} documentId - Document UUID
   * @returns {Promise<string>} Reconstructed content
   */
  async rebuildDocument(documentId) {
    try {
      // Get all operations in order
      const operations = await this.getHistory(documentId, 0, 10000);

      // Start with empty content
      let content = '';

      // Apply each operation in order
      for (const op of operations) {
        const operation = {
          type: op.operation_type,
          position: op.position,
          content: op.content,
          length: op.content ? op.content.length : 1
        };
        content = applyOperation(content, operation);
      }

      return content;
    } catch (error) {
      console.error('Error in rebuildDocument:', error);
      throw error;
    }
  }

  /**
   * Save document snapshot to database
   * @param {string} documentId - Document UUID
   */
  async saveSnapshot(documentId) {
    try {
      const doc = await this.loadDocument(documentId);

      await pool.query(
        'UPDATE documents SET content = $1, version = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
        [doc.content, doc.version, documentId]
      );

      console.log(`Snapshot saved for document ${documentId} at version ${doc.version}`);
    } catch (error) {
      console.error('Error in saveSnapshot:', error);
      throw error;
    }
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache stats
   */
  getCacheStats() {
    return {
      documentsInCache: this.documentCache.size,
      documents: Array.from(this.documentCache.keys())
    };
  }
}

// Export singleton instance
module.exports = new OTEngine();

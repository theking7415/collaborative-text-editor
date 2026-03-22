const Version = require('../models/version');
const pool = require('../config/database');
const axios = require('axios');

const SYNC_SERVICE_URL = process.env.SYNC_SERVICE_URL || 'http://sync-service:3003';

/**
 * Version Controller
 * Handles version control operations
 */
class VersionController {
  /**
   * Create a new version snapshot
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async createVersion(req, res) {
    try {
      const { documentId } = req.params;
      const { description } = req.body;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const accessLevel = permissionResult.rows[0].access_level;
      if (accessLevel === 'viewer') {
        return res.status(403).json({
          error: 'Viewers cannot create versions'
        });
      }

      // Get current document content
      const docQuery = 'SELECT content FROM documents WHERE id = $1';
      const docResult = await pool.query(docQuery, [documentId]);

      if (docResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const content = docResult.rows[0].content;

      // Create version
      const version = await Version.create({
        document_id: documentId,
        author_id: userId,
        content,
        description
      });

      // Cleanup old versions (keep last 20)
      await Version.cleanup(documentId, 20);

      res.status(201).json({
        version: {
          id: version.id,
          document_id: version.document_id,
          version_number: version.version_number,
          author_id: version.author_id,
          description: version.description,
          created_at: version.created_at,
          content_size: content.length
        }
      });
    } catch (error) {
      console.error('Error in createVersion:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get all versions for a document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getVersions(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;
      const page = parseInt(req.query.page) || 1;
      const limit = Math.min(parseInt(req.query.limit) || 20, 100);
      const offset = (page - 1) * limit;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Get versions
      const { versions, total } = await Version.findByDocument(documentId, limit, offset);

      res.json({
        versions,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      console.error('Error in getVersions:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get a specific version
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getVersion(req, res) {
    try {
      const { documentId, versionId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Get version
      const version = await Version.findById(versionId);

      if (!version || version.document_id !== documentId) {
        return res.status(404).json({
          error: 'Version not found'
        });
      }

      res.json({
        version
      });
    } catch (error) {
      console.error('Error in getVersion:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Restore a document to a previous version
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async restoreVersion(req, res) {
    try {
      const { documentId, versionId } = req.params;
      const userId = req.user.userId;

      // Check if user has editor or owner permission
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const accessLevel = permissionResult.rows[0].access_level;
      if (accessLevel === 'viewer') {
        return res.status(403).json({
          error: 'Viewers cannot restore versions'
        });
      }

      // Get version to restore
      const version = await Version.findById(versionId);

      if (!version || version.document_id !== documentId) {
        return res.status(404).json({
          error: 'Version not found'
        });
      }

      // Update document with version content
      const updateQuery = `
        UPDATE documents
        SET content = $1, version = version + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING id, title, content, version, updated_at
      `;
      const result = await pool.query(updateQuery, [version.content, documentId]);

      // Broadcast version restore to all connected users
      try {
        await axios.post(`${SYNC_SERVICE_URL}/api/sync/broadcast-version-restore`, {
          documentId,
          content: version.content,
          versionNumber: version.version_number
        });
        console.log(`Broadcasted version restore for document ${documentId}`);
      } catch (broadcastError) {
        console.error('Failed to broadcast version restore:', broadcastError.message);
        // Don't fail the restore if broadcast fails
      }

      res.json({
        success: true,
        message: `Document restored to version ${version.version_number}`,
        document: result.rows[0]
      });
    } catch (error) {
      console.error('Error in restoreVersion:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Compare two versions
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async compareVersions(req, res) {
    try {
      const { documentId } = req.params;
      const { version1, version2 } = req.query;
      const userId = req.user.userId;

      if (!version1 || !version2) {
        return res.status(400).json({
          error: 'Both version1 and version2 query parameters are required'
        });
      }

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Get both versions
      const v1 = await Version.findByNumber(documentId, parseInt(version1));
      const v2 = await Version.findByNumber(documentId, parseInt(version2));

      if (!v1 || !v2) {
        return res.status(404).json({
          error: 'One or both versions not found'
        });
      }

      // Simple diff - just return both versions
      // A real implementation would use a diff library
      res.json({
        version1: {
          version_number: v1.version_number,
          content: v1.content,
          author_name: v1.author_name,
          created_at: v1.created_at,
          description: v1.description
        },
        version2: {
          version_number: v2.version_number,
          content: v2.content,
          author_name: v2.author_name,
          created_at: v2.created_at,
          description: v2.description
        },
        diff: {
          note: 'Client-side diff implementation recommended',
          length_diff: v2.content.length - v1.content.length
        }
      });
    } catch (error) {
      console.error('Error in compareVersions:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Update version description
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async updateVersionDescription(req, res) {
    try {
      const { documentId, versionId } = req.params;
      const { description } = req.body;
      const userId = req.user.userId;

      if (!description || description.trim().length === 0) {
        return res.status(400).json({
          error: 'Description is required'
        });
      }

      // Check if user has permission
      const permissionQuery = `
        SELECT access_level FROM permissions
        WHERE document_id = $1 AND user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Check if version exists and belongs to document
      const version = await Version.findById(versionId);
      if (!version || version.document_id !== documentId) {
        return res.status(404).json({
          error: 'Version not found'
        });
      }

      // Update description
      const updatedVersion = await Version.updateDescription(versionId, description.trim());

      res.json({
        version: updatedVersion
      });
    } catch (error) {
      console.error('Error in updateVersionDescription:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }
}

module.exports = VersionController;

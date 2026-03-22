const Document = require('../models/document');
const Permission = require('../models/permission');
const pool = require('../config/database');

/**
 * Document Controller
 * Handles document CRUD operations and sharing
 */
class DocumentController {
  /**
   * Create a new document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async createDocument(req, res) {
    try {
      const { title, content } = req.body;
      const owner_id = req.user.userId;

      // Validate title
      if (!title || title.trim().length === 0) {
        return res.status(400).json({
          error: 'Title is required'
        });
      }

      if (title.length > 500) {
        return res.status(400).json({
          error: 'Title must not exceed 500 characters'
        });
      }

      // Create document
      const document = await Document.create({
        title: title.trim(),
        content: content || '',
        owner_id
      });

      res.status(201).json({
        document
      });
    } catch (error) {
      console.error('Error in createDocument:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get all documents accessible by the user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getDocuments(req, res) {
    try {
      const userId = req.user.userId;
      const page = parseInt(req.query.page) || 1;
      const limit = Math.min(parseInt(req.query.limit) || 10, 100);
      const offset = (page - 1) * limit;

      const { documents, total } = await Document.findByUser(userId, limit, offset);

      res.json({
        documents,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      console.error('Error in getDocuments:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get a specific document by ID
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getDocument(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      // Check permission
      const permission = await Permission.check(id, userId);
      if (!permission) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Get document
      const document = await Document.findById(id);
      if (!document) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      res.json({
        document,
        permission
      });
    } catch (error) {
      console.error('Error in getDocument:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Update a document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async updateDocument(req, res) {
    try {
      const { id } = req.params;
      const { title, content } = req.body;
      const userId = req.user.userId;

      // Check if user has editor or owner permission
      const hasPermission = await Permission.hasPermission(id, userId, 'editor');
      if (!hasPermission) {
        return res.status(403).json({
          error: 'You do not have permission to edit this document'
        });
      }

      // Validate updates
      const updates = {};
      if (title !== undefined) {
        if (title.trim().length === 0) {
          return res.status(400).json({
            error: 'Title cannot be empty'
          });
        }
        if (title.length > 500) {
          return res.status(400).json({
            error: 'Title must not exceed 500 characters'
          });
        }
        updates.title = title.trim();
      }

      if (content !== undefined) {
        updates.content = content;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: 'No updates provided'
        });
      }

      // Update document
      const document = await Document.update(id, updates);

      res.json({
        document
      });
    } catch (error) {
      console.error('Error in updateDocument:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Delete a document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async deleteDocument(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      // Check if user is owner
      const permission = await Permission.check(id, userId);
      if (permission !== 'owner') {
        return res.status(403).json({
          error: 'Only the owner can delete this document'
        });
      }

      // Delete document
      const deleted = await Document.delete(id);
      if (!deleted) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      res.json({
        success: true,
        message: 'Document deleted successfully'
      });
    } catch (error) {
      console.error('Error in deleteDocument:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Share a document with another user
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async shareDocument(req, res) {
    try {
      const { id } = req.params;
      const { user_email, access_level } = req.body;
      const userId = req.user.userId;

      // Validate access level
      if (!['editor', 'viewer'].includes(access_level)) {
        return res.status(400).json({
          error: 'Invalid access level. Must be "editor" or "viewer"'
        });
      }

      // Check if user is owner
      const permission = await Permission.check(id, userId);
      if (permission !== 'owner') {
        return res.status(403).json({
          error: 'Only the owner can share this document'
        });
      }

      // Find user by email
      const userQuery = 'SELECT id FROM users WHERE email = $1';
      const userResult = await pool.query(userQuery, [user_email]);

      if (userResult.rows.length === 0) {
        return res.status(404).json({
          error: 'User not found'
        });
      }

      const shareWithUserId = userResult.rows[0].id;

      // Don't allow sharing with self
      if (shareWithUserId === userId) {
        return res.status(400).json({
          error: 'Cannot share document with yourself'
        });
      }

      // Grant permission
      const newPermission = await Permission.grant(id, shareWithUserId, access_level);

      res.status(201).json({
        permission: newPermission
      });
    } catch (error) {
      console.error('Error in shareDocument:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Get all permissions for a document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getPermissions(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.userId;

      // Check if user is owner
      const permission = await Permission.check(id, userId);
      if (permission !== 'owner') {
        return res.status(403).json({
          error: 'Only the owner can view permissions'
        });
      }

      // Get permissions
      const permissions = await Permission.list(id);

      res.json({
        permissions
      });
    } catch (error) {
      console.error('Error in getPermissions:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }

  /**
   * Revoke a user's permission
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async revokePermission(req, res) {
    try {
      const { id, userId: targetUserId } = req.params;
      const userId = req.user.userId;

      // Check if user is owner
      const permission = await Permission.check(id, userId);
      if (permission !== 'owner') {
        return res.status(403).json({
          error: 'Only the owner can revoke permissions'
        });
      }

      // Revoke permission
      const revoked = await Permission.revoke(id, targetUserId);
      if (!revoked) {
        return res.status(404).json({
          error: 'Permission not found or cannot revoke owner permission'
        });
      }

      res.json({
        success: true,
        message: 'Permission revoked successfully'
      });
    } catch (error) {
      console.error('Error in revokePermission:', error);
      res.status(500).json({
        error: 'Internal server error'
      });
    }
  }
}

module.exports = DocumentController;

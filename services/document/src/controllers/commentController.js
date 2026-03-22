const pool = require('../config/database');

/**
 * Comment Controller
 * Handles document comments
 */
class CommentController {
  /**
   * Get all comments for a document
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async getComments(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to view document
      const permissionQuery = `
        SELECT p.access_level
        FROM permissions p
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Get all comments for the document with user information
      const commentsQuery = `
        SELECT
          c.id,
          c.content,
          c.position,
          c.thread_id,
          c.created_at,
          c.updated_at,
          u.id as user_id,
          u.name as user_name,
          u.email as user_email
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.document_id = $1
        ORDER BY c.created_at ASC
      `;
      const commentsResult = await pool.query(commentsQuery, [documentId]);

      res.json({
        comments: commentsResult.rows
      });
    } catch (error) {
      console.error('Error in getComments:', error);
      res.status(500).json({
        error: 'Failed to fetch comments'
      });
    }
  }

  /**
   * Create a new comment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async createComment(req, res) {
    try {
      const { documentId } = req.params;
      const { content, position, thread_id } = req.body;
      const userId = req.user.userId;

      // Check if user has permission to comment (at least viewer access)
      const permissionQuery = `
        SELECT p.access_level
        FROM permissions p
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      // Create the comment
      const insertQuery = `
        INSERT INTO comments (document_id, user_id, content, position, thread_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      const insertResult = await pool.query(insertQuery, [
        documentId,
        userId,
        content,
        position || null,
        thread_id || null
      ]);

      // Get user information
      const userQuery = `
        SELECT id, name, email
        FROM users
        WHERE id = $1
      `;
      const userResult = await pool.query(userQuery, [userId]);

      const comment = {
        ...insertResult.rows[0],
        user_name: userResult.rows[0].name,
        user_email: userResult.rows[0].email
      };

      res.status(201).json({
        comment
      });
    } catch (error) {
      console.error('Error in createComment:', error);
      res.status(500).json({
        error: 'Failed to create comment'
      });
    }
  }

  /**
   * Update a comment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async updateComment(req, res) {
    try {
      const { documentId, commentId } = req.params;
      const { content } = req.body;
      const userId = req.user.userId;

      // Check if comment exists and belongs to user
      const commentQuery = `
        SELECT c.*, p.access_level
        FROM comments c
        JOIN permissions p ON c.document_id = p.document_id
        WHERE c.id = $1 AND c.document_id = $2 AND p.user_id = $3
      `;
      const commentResult = await pool.query(commentQuery, [commentId, documentId, userId]);

      if (commentResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Comment not found'
        });
      }

      // Only the comment author can update it
      if (commentResult.rows[0].user_id !== userId) {
        return res.status(403).json({
          error: 'You can only edit your own comments'
        });
      }

      // Update the comment
      const updateQuery = `
        UPDATE comments
        SET content = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *
      `;
      const updateResult = await pool.query(updateQuery, [content, commentId]);

      // Get user information
      const userQuery = `
        SELECT id, name, email
        FROM users
        WHERE id = $1
      `;
      const userResult = await pool.query(userQuery, [userId]);

      const comment = {
        ...updateResult.rows[0],
        user_name: userResult.rows[0].name,
        user_email: userResult.rows[0].email
      };

      res.json({
        comment
      });
    } catch (error) {
      console.error('Error in updateComment:', error);
      res.status(500).json({
        error: 'Failed to update comment'
      });
    }
  }

  /**
   * Delete a comment
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async deleteComment(req, res) {
    try {
      const { documentId, commentId } = req.params;
      const userId = req.user.userId;

      // Check if comment exists and get user's permission level
      const commentQuery = `
        SELECT c.*, p.access_level
        FROM comments c
        JOIN permissions p ON c.document_id = p.document_id
        WHERE c.id = $1 AND c.document_id = $2 AND p.user_id = $3
      `;
      const commentResult = await pool.query(commentQuery, [commentId, documentId, userId]);

      if (commentResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Comment not found'
        });
      }

      const comment = commentResult.rows[0];

      // Only the comment author or document owner can delete it
      if (comment.user_id !== userId && comment.access_level !== 'owner') {
        return res.status(403).json({
          error: 'You can only delete your own comments or must be the document owner'
        });
      }

      // Delete the comment
      const deleteQuery = `
        DELETE FROM comments
        WHERE id = $1
      `;
      await pool.query(deleteQuery, [commentId]);

      res.json({
        success: true,
        message: 'Comment deleted'
      });
    } catch (error) {
      console.error('Error in deleteComment:', error);
      res.status(500).json({
        error: 'Failed to delete comment'
      });
    }
  }
}

module.exports = CommentController;

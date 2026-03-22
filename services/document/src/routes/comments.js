const express = require('express');
const router = express.Router();
const CommentController = require('../controllers/commentController');
const authenticate = require('../middleware/authenticate');

/**
 * Comment Routes
 * All routes are prefixed with /api/documents/:documentId/comments and require authentication
 */

// Apply authentication to all routes
router.use(authenticate);

/**
 * GET /api/documents/:documentId/comments
 * Get all comments for a document
 */
router.get('/:documentId/comments', CommentController.getComments);

/**
 * POST /api/documents/:documentId/comments
 * Create a new comment
 */
router.post('/:documentId/comments', CommentController.createComment);

/**
 * PUT /api/documents/:documentId/comments/:commentId
 * Update a comment
 */
router.put('/:documentId/comments/:commentId', CommentController.updateComment);

/**
 * DELETE /api/documents/:documentId/comments/:commentId
 * Delete a comment
 */
router.delete('/:documentId/comments/:commentId', CommentController.deleteComment);

module.exports = router;

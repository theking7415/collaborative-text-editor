const express = require('express');
const router = express.Router();
const DocumentController = require('../controllers/documentController');
const authenticate = require('../middleware/authenticate');

/**
 * Document Routes
 * All routes are prefixed with /api/documents and require authentication
 */

// Apply authentication to all routes
router.use(authenticate);

/**
 * POST /api/documents
 * Create a new document
 * Body: { title, content? }
 */
router.post('/', DocumentController.createDocument);

/**
 * GET /api/documents
 * Get all documents accessible by the user
 * Query: { page?, limit? }
 */
router.get('/', DocumentController.getDocuments);

/**
 * GET /api/documents/:id
 * Get a specific document
 */
router.get('/:id', DocumentController.getDocument);

/**
 * PUT /api/documents/:id
 * Update a document
 * Body: { title?, content? }
 */
router.put('/:id', DocumentController.updateDocument);

/**
 * DELETE /api/documents/:id
 * Delete a document (owner only)
 */
router.delete('/:id', DocumentController.deleteDocument);

/**
 * POST /api/documents/:id/share
 * Share a document with another user
 * Body: { user_email, access_level }
 */
router.post('/:id/share', DocumentController.shareDocument);

/**
 * GET /api/documents/:id/permissions
 * Get all permissions for a document (owner only)
 */
router.get('/:id/permissions', DocumentController.getPermissions);

/**
 * DELETE /api/documents/:id/permissions/:userId
 * Revoke a user's permission (owner only)
 */
router.delete('/:id/permissions/:userId', DocumentController.revokePermission);

module.exports = router;

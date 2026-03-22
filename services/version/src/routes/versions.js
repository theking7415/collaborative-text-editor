const express = require('express');
const router = express.Router();
const VersionController = require('../controllers/versionController');
const authenticate = require('../middleware/authenticate');

/**
 * Version Routes
 * All routes are prefixed with /api/versions and require authentication
 */

// Apply authentication to all routes
router.use(authenticate);

/**
 * POST /api/versions/:documentId
 * Create a new version snapshot
 * Body: { description?: string }
 */
router.post('/:documentId', VersionController.createVersion);

/**
 * GET /api/versions/:documentId
 * Get all versions for a document
 * Query: { page?, limit? }
 */
router.get('/:documentId', VersionController.getVersions);

/**
 * GET /api/versions/:documentId/:versionId
 * Get a specific version
 */
router.get('/:documentId/:versionId', VersionController.getVersion);

/**
 * POST /api/versions/:documentId/:versionId/restore
 * Restore document to a previous version
 */
router.post('/:documentId/:versionId/restore', VersionController.restoreVersion);

/**
 * GET /api/versions/:documentId/compare
 * Compare two versions
 * Query: { version1: number, version2: number }
 */
router.get('/:documentId/compare', VersionController.compareVersions);

/**
 * PATCH /api/versions/:documentId/:versionId
 * Update version description
 * Body: { description: string }
 */
router.patch('/:documentId/:versionId', VersionController.updateVersionDescription);

module.exports = router;

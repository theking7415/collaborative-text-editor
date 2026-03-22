const express = require('express');
const router = express.Router();
const ExportController = require('../controllers/exportController');
const authenticate = require('../middleware/authenticate');

/**
 * Export Routes
 * All routes are prefixed with /api/export and require authentication
 */

// Apply authentication to all routes
router.use(authenticate);

/**
 * GET /api/export/:documentId/pdf
 * Export document as PDF - DISABLED (requires Puppeteer/Chromium)
 */
// router.get('/:documentId/pdf', ExportController.exportPDF);

/**
 * GET /api/export/:documentId/txt
 * Export document as plain text
 */
router.get('/:documentId/txt', ExportController.exportTXT);

/**
 * GET /api/export/:documentId/md
 * Export document as Markdown
 */
router.get('/:documentId/md', ExportController.exportMD);

/**
 * GET /api/export/:documentId/html
 * Export document as HTML
 */
router.get('/:documentId/html', ExportController.exportHTML);

/**
 * GET /api/export/:documentId/docx
 * Export document as Microsoft Word (.docx)
 */
router.get('/:documentId/docx', ExportController.exportDOCX);

module.exports = router;

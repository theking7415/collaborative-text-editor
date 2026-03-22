const pool = require('../config/database');
const { convert } = require('html-to-text');
const TurndownService = require('turndown');
// const puppeteer = require('puppeteer'); // Removed - requires Chromium
const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = require('docx');
const { parseDocument } = require('htmlparser2');

/**
 * Export Controller
 * Handles document export in various formats (PDF, TXT, MD, HTML)
 */
class ExportController {
  /**
   * Export document as PDF - DISABLED (requires Puppeteer/Chromium)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  /*
  static async exportPDF(req, res) {
    let browser;
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT p.access_level, d.title, d.content
        FROM permissions p
        JOIN documents d ON d.id = p.document_id
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const { title, content } = permissionResult.rows[0];

      // Create HTML document with styling
      const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 40px;
      line-height: 1.6;
    }
    h1 {
      color: #333;
      border-bottom: 2px solid #4ECDC4;
      padding-bottom: 10px;
    }
    strong { font-weight: bold; }
    em { font-style: italic; }
    u { text-decoration: underline; }
    a { color: #4ECDC4; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div>${content || '<p>Empty document</p>'}</div>
</body>
</html>
      `;

      // Launch puppeteer to generate PDF
      browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined
      });
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm'
        }
      });

      await browser.close();

      // Send PDF file
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error in exportPDF:', error);
      if (browser) {
        await browser.close();
      }
      res.status(500).json({
        error: 'Failed to export PDF'
      });
    }
  }
  */

  /**
   * Export document as plain text
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async exportTXT(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT p.access_level, d.title, d.content
        FROM permissions p
        JOIN documents d ON d.id = p.document_id
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const { title, content } = permissionResult.rows[0];

      // More aggressive HTML stripping - remove ALL tags
      let text = content || '';

      // First, replace common block elements with newlines
      text = text.replace(/<\/p>/gi, '\n');
      text = text.replace(/<br\s*\/?>/gi, '\n');
      text = text.replace(/<\/div>/gi, '\n');
      text = text.replace(/<\/h[1-6]>/gi, '\n');
      text = text.replace(/<\/li>/gi, '\n');

      // Remove ALL HTML tags
      text = text.replace(/<[^>]*>/g, '');

      // Decode HTML entities
      text = text.replace(/&nbsp;/g, ' ');
      text = text.replace(/&amp;/g, '&');
      text = text.replace(/&lt;/g, '<');
      text = text.replace(/&gt;/g, '>');
      text = text.replace(/&quot;/g, '"');
      text = text.replace(/&#39;/g, "'");

      // Clean up excessive newlines (max 2 consecutive)
      text = text.replace(/\n{3,}/g, '\n\n');

      // Trim whitespace from each line
      text = text.split('\n').map(line => line.trim()).join('\n');

      // Remove leading/trailing whitespace
      text = text.trim();

      const txtContent = `${title}\n${'='.repeat(title.length)}\n\n${text || 'Empty document'}`;

      // Send TXT file
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.txt"`);
      res.send(txtContent);
    } catch (error) {
      console.error('Error in exportTXT:', error);
      res.status(500).json({
        error: 'Failed to export TXT'
      });
    }
  }

  /**
   * Export document as Markdown
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async exportMD(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT p.access_level, d.title, d.content
        FROM permissions p
        JOIN documents d ON d.id = p.document_id
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const { title, content } = permissionResult.rows[0];

      // Convert HTML to Markdown
      const turndownService = new TurndownService({
        headingStyle: 'atx',
        codeBlockStyle: 'fenced'
      });
      const markdown = turndownService.turndown(content || '');

      const mdContent = `# ${title}\n\n${markdown}`;

      // Send MD file
      res.setHeader('Content-Type', 'text/markdown');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.md"`);
      res.send(mdContent);
    } catch (error) {
      console.error('Error in exportMD:', error);
      res.status(500).json({
        error: 'Failed to export Markdown'
      });
    }
  }

  /**
   * Export document as HTML
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async exportHTML(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT p.access_level, d.title, d.content
        FROM permissions p
        JOIN documents d ON d.id = p.document_id
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const { title, content } = permissionResult.rows[0];

      // Create standalone HTML document
      const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
      line-height: 1.6;
      color: #333;
    }
    h1 {
      color: #2c3e50;
      border-bottom: 3px solid #4ECDC4;
      padding-bottom: 10px;
      margin-bottom: 30px;
    }
    strong { font-weight: 600; }
    em { font-style: italic; }
    u { text-decoration: underline; }
    a { color: #4ECDC4; text-decoration: none; }
    a:hover { text-decoration: underline; }
    blockquote {
      border-left: 4px solid #4ECDC4;
      margin: 20px 0;
      padding-left: 20px;
      color: #666;
    }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="content">
    ${content || '<p>Empty document</p>'}
  </div>
</body>
</html>`;

      // Send HTML file
      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.html"`);
      res.send(htmlContent);
    } catch (error) {
      console.error('Error in exportHTML:', error);
      res.status(500).json({
        error: 'Failed to export HTML'
      });
    }
  }

  /**
   * Export document as DOCX (Microsoft Word)
   * @param {Object} req - Express request object
   * @param {Object} res - Express response object
   */
  static async exportDOCX(req, res) {
    try {
      const { documentId } = req.params;
      const userId = req.user.userId;

      // Check if user has permission to access document
      const permissionQuery = `
        SELECT p.access_level, d.title, d.content
        FROM permissions p
        JOIN documents d ON d.id = p.document_id
        WHERE p.document_id = $1 AND p.user_id = $2
      `;
      const permissionResult = await pool.query(permissionQuery, [documentId, userId]);

      if (permissionResult.rows.length === 0) {
        return res.status(404).json({
          error: 'Document not found'
        });
      }

      const { title, content } = permissionResult.rows[0];

      // Parse HTML content and convert to docx paragraphs
      const paragraphs = await ExportController.parseHTMLToDocxParagraphs(content || '<p>Empty document</p>', title);

      // Create docx document
      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs
        }]
      });

      // Generate docx buffer
      const buffer = await Packer.toBuffer(doc);

      // Send docx file
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${title}.docx"`);
      res.send(buffer);
    } catch (error) {
      console.error('Error in exportDOCX:', error);
      res.status(500).json({
        error: 'Failed to export DOCX'
      });
    }
  }

  /**
   * Helper function to parse HTML and convert to docx paragraphs
   * @param {string} htmlContent - HTML content to parse
   * @param {string} title - Document title
   * @returns {Array} Array of docx paragraph objects
   */
  static async parseHTMLToDocxParagraphs(htmlContent, title) {
    const paragraphs = [];

    // Add title as heading
    paragraphs.push(
      new Paragraph({
        text: title,
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 200 }
      })
    );

    // Strip HTML tags more carefully to preserve structure
    let text = htmlContent || '';

    // Replace block elements with special markers
    text = text.replace(/<\/p>/gi, '\n¶\n');
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<\/div>/gi, '\n¶\n');
    text = text.replace(/<\/h[1-6]>/gi, '\n¶\n');
    text = text.replace(/<\/li>/gi, '\n');
    text = text.replace(/<ul>/gi, '\n');
    text = text.replace(/<\/ul>/gi, '\n');
    text = text.replace(/<ol>/gi, '\n');
    text = text.replace(/<\/ol>/gi, '\n');

    // Handle text formatting - preserve for now but we'll strip in next step
    const boldRegex = /<(strong|b)>(.*?)<\/(strong|b)>/gi;
    const italicRegex = /<(em|i)>(.*?)<\/(em|i)>/gi;
    const underlineRegex = /<u>(.*?)<\/u>/gi;

    // For now, keep the content but remove tags
    text = text.replace(boldRegex, '$2');
    text = text.replace(italicRegex, '$2');
    text = text.replace(underlineRegex, '$1');

    // Remove ALL remaining HTML tags
    text = text.replace(/<[^>]*>/g, '');

    // Decode HTML entities
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    text = text.replace(/&quot;/g, '"');
    text = text.replace(/&#39;/g, "'");
    text = text.replace(/&apos;/g, "'");

    // Split by paragraph markers
    const blocks = text.split('¶');

    for (const block of blocks) {
      const trimmedBlock = block.trim();

      if (trimmedBlock) {
        // Split by newlines within the block
        const lines = trimmedBlock.split('\n').filter(line => line.trim());

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (trimmedLine) {
            paragraphs.push(
              new Paragraph({
                children: [new TextRun({ text: trimmedLine })],
                spacing: { after: 120 }
              })
            );
          }
        }
      } else {
        // Empty block - add small spacing
        paragraphs.push(
          new Paragraph({
            children: [new TextRun({ text: '' })],
            spacing: { after: 60 }
          })
        );
      }
    }

    // If no paragraphs were created besides title, add empty content message
    if (paragraphs.length === 1) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: '' })]
        })
      );
    }

    return paragraphs;
  }
}

module.exports = ExportController;

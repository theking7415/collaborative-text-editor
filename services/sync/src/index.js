const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/database');
const session = require('./models/session');
const otEngine = require('./ot/engine');
const {
  handleJoin,
  handleOperation,
  handleCursor,
  handleLeave,
  handleDisconnect
} = require('./websocket/handlers');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

// Test database connection on startup
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('✗ Database connection failed:', err.message);
  } else {
    console.log('✓ Database connected successfully');
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'sync-service',
    timestamp: new Date().toISOString(),
    stats: {
      activeSessions: session.getSessionCount(),
      connectedUsers: session.getTotalUsers(),
      cachedDocuments: otEngine.getCacheStats().documentsInCache
    }
  });
});

// API endpoint to get document history
app.get('/api/sync/history/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    const fromVersion = parseInt(req.query.fromVersion) || 0;
    const limit = Math.min(parseInt(req.query.limit) || 100, 1000);

    const history = await otEngine.getHistory(documentId, fromVersion, limit);

    res.json({
      documentId,
      operations: history,
      count: history.length
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Handle join event
  socket.on('join', (data) => handleJoin(io, socket, data));

  // Handle operation event
  socket.on('operation', (data) => handleOperation(io, socket, data));

  // Handle cursor position update
  socket.on('cursor', (data) => handleCursor(io, socket, data));

  // Handle snapshot save
  socket.on('snapshot', async (data) => {
    const { documentId, htmlContent } = data;
    try {
      // Save HTML snapshot to database
      await pool.query(
        'UPDATE documents SET content = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [htmlContent, documentId]
      );
      console.log(`Snapshot saved for document ${documentId}`);
    } catch (error) {
      console.error('Error saving snapshot:', error);
    }
  });

  // Handle leave event
  socket.on('leave', (data) => handleLeave(io, socket, data));

  // Handle disconnect
  socket.on('disconnect', () => handleDisconnect(io, socket));
});

// HTTP endpoint to broadcast version restore to all connected users
app.post('/api/sync/broadcast-version-restore', express.json(), async (req, res) => {
  try {
    const { documentId, content, versionNumber } = req.body;

    if (!documentId || !content) {
      return res.status(400).json({ error: 'documentId and content are required' });
    }

    console.log(`Broadcasting version restore for document ${documentId} to version ${versionNumber}`);

    // Clear the OT engine cache for this document to force reload from database
    otEngine.clearCache(documentId);
    console.log(`Cleared OT engine cache for document ${documentId}`);

    // Broadcast to all users in the document room
    io.to(documentId).emit('version-restored', {
      documentId,
      content,
      versionNumber,
      timestamp: new Date().toISOString()
    });

    res.json({ success: true, message: 'Version restore broadcasted and cache cleared' });
  } catch (error) {
    console.error('Error broadcasting version restore:', error);
    res.status(500).json({ error: 'Failed to broadcast version restore' });
  }
});

// Periodic cleanup and snapshot saving
setInterval(async () => {
  const stats = otEngine.getCacheStats();
  console.log(`Active sessions: ${session.getSessionCount()}, Cached documents: ${stats.documentsInCache}`);

  // Save snapshots for active documents
  for (const documentId of stats.documents) {
    try {
      await otEngine.saveSnapshot(documentId);
    } catch (error) {
      console.error(`Failed to save snapshot for ${documentId}:`, error.message);
    }
  }
}, 60000); // Every minute

server.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Sync service running on port ${PORT}`);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  io.close(() => {
    pool.end(() => {
      console.log('Database pool closed');
      process.exit(0);
    });
  });
});
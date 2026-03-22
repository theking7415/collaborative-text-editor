const express = require('express');
const cors = require('cors');
require('dotenv').config();

const documentRoutes = require('./routes/documents');
const exportRoutes = require('./routes/export');
const commentRoutes = require('./routes/comments');
const pool = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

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
    service: 'document-service',
    timestamp: new Date().toISOString()
  });
});

// Test endpoint
app.get('/', (req, res) => {
  res.json({ message: 'Document Service API' });
});

// Document routes
app.use('/api/documents', documentRoutes);

// Comment routes
app.use('/api/documents', commentRoutes);

// Export routes
app.use('/api/export', exportRoutes);

// 404 handler - must be after all routes
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found'
  });
});

// Global error handler - must be last
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error'
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ Document service running on port ${PORT}`);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  pool.end(() => {
    console.log('Database pool closed');
    process.exit(0);
  });
});
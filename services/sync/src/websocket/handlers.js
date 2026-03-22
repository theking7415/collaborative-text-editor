const jwt = require('jsonwebtoken');
const otEngine = require('../ot/engine');
const session = require('../models/session');
const pool = require('../config/database');

/**
 * WebSocket Event Handlers
 * Handles all Socket.IO events for real-time collaboration
 */

/**
 * Handle user joining a document session
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket.IO socket instance
 * @param {Object} data - { documentId, token }
 */
async function handleJoin(io, socket, data) {
  try {
    const { documentId, token } = data;

    if (!documentId || !token) {
      return socket.emit('error', { message: 'Document ID and token are required' });
    }

    // Verify JWT token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return socket.emit('error', { message: 'Invalid or expired token' });
    }

    // Check if user has permission to access document
    const permissionQuery = `
      SELECT access_level FROM permissions
      WHERE document_id = $1 AND user_id = $2
    `;
    const permissionResult = await pool.query(permissionQuery, [documentId, decoded.userId]);

    if (permissionResult.rows.length === 0) {
      return socket.emit('error', { message: 'You do not have access to this document' });
    }

    // Get user info
    const userQuery = 'SELECT name, email FROM users WHERE id = $1';
    const userResult = await pool.query(userQuery, [decoded.userId]);

    if (userResult.rows.length === 0) {
      return socket.emit('error', { message: 'User not found' });
    }

    const user = userResult.rows[0];

    // Add user to session
    const userData = session.join(documentId, socket.id, {
      userId: decoded.userId,
      userName: user.name,
      email: user.email
    });

    // Join Socket.IO room
    socket.join(documentId);

    // Load document from database (to get Delta content with formatting)
    const docQuery = 'SELECT content, version FROM documents WHERE id = $1';
    const docResult = await pool.query(docQuery, [documentId]);

    if (docResult.rows.length === 0) {
      return socket.emit('error', { message: 'Document not found' });
    }

    const doc = docResult.rows[0];

    // Get active users (exclude self - only show other users)
    const activeUsers = session.getActiveUsers(documentId)
      .filter(user => user.socketId !== socket.id);

    // Send joined confirmation to the user
    const joinResponse = {
      documentId,
      content: doc.content,  // This is now the Delta JSON from the database
      version: doc.version,
      activeUsers,
      userColor: userData.color
    };
    console.log(`[handleJoin] Emitting 'joined' event to socket ${socket.id}:`, JSON.stringify(joinResponse).substring(0, 200));
    socket.emit('joined', joinResponse);

    // Notify other users in the document
    socket.to(documentId).emit('presence', {
      documentId,
      userId: decoded.userId,
      userName: userData.userName,
      color: userData.color,
      action: 'joined'
    });

    console.log(`User ${userData.userName} joined document ${documentId}`);
  } catch (error) {
    console.error('Error in handleJoin:', error);
    socket.emit('error', { message: 'Failed to join document' });
  }
}

/**
 * Handle operation from a user
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket.IO socket instance
 * @param {Object} data - { documentId, operation }
 */
async function handleOperation(io, socket, data) {
  try {
    const { documentId, operation } = data;

    if (!documentId || !operation) {
      return socket.emit('error', { message: 'Document ID and operation are required' });
    }

    // Get user from session
    const userData = session.getUserBySocket(socket.id);

    if (!userData || userData.documentId !== documentId) {
      return socket.emit('error', { message: 'Not in document session' });
    }

    // Validate operation
    if (!['insert', 'delete', 'format'].includes(operation.type)) {
      return socket.emit('error', { message: 'Invalid operation type' });
    }

    if (typeof operation.position !== 'number' || operation.position < 0) {
      return socket.emit('error', { message: 'Invalid operation position' });
    }

    if (operation.type === 'insert' && !operation.content) {
      return socket.emit('error', { message: 'Insert operation requires content' });
    }

    if (operation.type === 'format' && (!operation.length || !operation.attributes)) {
      return socket.emit('error', { message: 'Format operation requires length and attributes' });
    }

    // Add userId to operation
    operation.userId = userData.userId;

    // Apply operation through OT engine
    const result = await otEngine.applyOperation(documentId, operation, userData.userId);

    // Send acknowledgment to sender
    socket.emit('ack', {
      operationId: data.operationId || Date.now(),
      version: result.version
    });

    // Broadcast transformed operation to other users in the document
    socket.to(documentId).emit('operation', {
      documentId,
      operation: result.operation,
      userId: userData.userId,
      userName: userData.userName,
      version: result.version
    });

    console.log(`Operation applied: ${operation.type} by ${userData.userName} in document ${documentId}`);
  } catch (error) {
    console.error('Error in handleOperation:', error);
    socket.emit('error', { message: 'Failed to apply operation' });
  }
}

/**
 * Handle cursor position update
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket.IO socket instance
 * @param {Object} data - { documentId, position, selection }
 */
async function handleCursor(io, socket, data) {
  try {
    const { documentId, position, selection } = data;

    if (!documentId || typeof position !== 'number') {
      return socket.emit('error', { message: 'Document ID and position are required' });
    }

    // Get user from session
    const userData = session.getUserBySocket(socket.id);

    if (!userData || userData.documentId !== documentId) {
      return;
    }

    // Broadcast cursor position to other users
    socket.to(documentId).emit('cursor', {
      documentId,
      userId: userData.userId,
      userName: userData.userName,
      color: userData.color,
      position,
      selection
    });
  } catch (error) {
    console.error('Error in handleCursor:', error);
  }
}

/**
 * Handle user leaving a document
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket.IO socket instance
 * @param {Object} data - { documentId }
 */
async function handleLeave(io, socket, data) {
  try {
    const { documentId } = data;

    if (!documentId) {
      return;
    }

    // Get user from session
    const userData = session.getUserBySocket(socket.id);

    if (!userData || userData.documentId !== documentId) {
      return;
    }

    // Remove from session
    session.leave(socket.id);

    // Leave Socket.IO room
    socket.leave(documentId);

    // Notify other users
    socket.to(documentId).emit('presence', {
      documentId,
      userId: userData.userId,
      userName: userData.userName,
      action: 'left'
    });

    console.log(`User ${userData.userName} left document ${documentId}`);
  } catch (error) {
    console.error('Error in handleLeave:', error);
  }
}

/**
 * Handle socket disconnection
 * @param {Object} io - Socket.IO server instance
 * @param {Object} socket - Socket.IO socket instance
 */
async function handleDisconnect(io, socket) {
  try {
    // Get user from session
    const userData = session.getUserBySocket(socket.id);

    if (!userData) {
      return;
    }

    const { documentId } = userData;

    // Remove from session
    session.leave(socket.id);

    // Notify other users in the document
    socket.to(documentId).emit('presence', {
      documentId,
      userId: userData.userId,
      userName: userData.userName,
      action: 'left'
    });

    console.log(`User ${userData.userName} disconnected from document ${documentId}`);
  } catch (error) {
    console.error('Error in handleDisconnect:', error);
  }
}

module.exports = {
  handleJoin,
  handleOperation,
  handleCursor,
  handleLeave,
  handleDisconnect
};

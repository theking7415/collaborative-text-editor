import { io } from 'socket.io-client';

let socket = null;

export const initializeSocket = () => {
  if (!socket) {
    socket = io('/', {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });
  }
  return socket;
};

export const getSocket = () => {
  if (!socket) {
    return initializeSocket();
  }
  return socket;
};

export const connectSocket = () => {
  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
  }
};

export const joinDocument = (documentId, token) => {
  const socket = getSocket();
  return new Promise((resolve, reject) => {
    // Remove any existing listeners first to avoid duplicates
    socket.off('joined');
    socket.off('error');

    console.log('[Socket] Setting up listeners for join, socket.connected:', socket.connected, 'socket.id:', socket.id);

    // Set up listeners BEFORE emitting
    const timeout = setTimeout(() => {
      console.error('[Socket] Join timeout - no response received');
      socket.off('joined');
      socket.off('error');
      reject(new Error('Join timeout'));
    }, 10000);

    const handleJoined = (data) => {
      console.log('[Socket] Received joined event:', data);
      clearTimeout(timeout);
      socket.off('error', handleError);
      resolve(data);
    };

    const handleError = (error) => {
      console.error('[Socket] Received error event:', error);
      clearTimeout(timeout);
      socket.off('joined', handleJoined);
      reject(new Error(error.message));
    };

    socket.once('joined', handleJoined);
    socket.once('error', handleError);

    // Wait for connection if not connected
    if (!socket.connected) {
      console.log('[Socket] Not connected, waiting for connection...');
      socket.once('connect', () => {
        console.log('[Socket] Connected, now emitting join event');
        socket.emit('join', { documentId, token });
      });
    } else {
      // Emit join event AFTER setting up listeners
      console.log('[Socket] Emitting join event for document:', documentId);
      socket.emit('join', { documentId, token });
    }
  });
};

export const leaveDocument = (documentId) => {
  const socket = getSocket();
  socket.emit('leave', { documentId });
};

export const sendOperation = (documentId, operation) => {
  const socket = getSocket();
  socket.emit('operation', { documentId, operation });
};

export const sendCursor = (documentId, position, selection) => {
  const socket = getSocket();
  socket.emit('cursor', { documentId, position, selection });
};

export const saveSnapshot = (documentId, htmlContent) => {
  const socket = getSocket();
  socket.emit('snapshot', { documentId, htmlContent });
};

export default {
  initializeSocket,
  getSocket,
  connectSocket,
  disconnectSocket,
  joinDocument,
  leaveDocument,
  sendOperation,
  sendCursor,
  saveSnapshot,
};

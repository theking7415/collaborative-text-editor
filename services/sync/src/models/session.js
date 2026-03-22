/**
 * Session Model
 * In-memory storage for active user sessions
 * Maps document IDs to active users
 */
class Session {
  constructor() {
    // Map: documentId -> Map(socketId -> userInfo)
    this.documentSessions = new Map();

    // Map: socketId -> { userId, documentId, userName, color }
    this.socketToUser = new Map();
  }

  /**
   * Add a user to a document session
   * @param {string} documentId - Document UUID
   * @param {string} socketId - Socket.IO socket ID
   * @param {Object} userInfo - User information
   * @param {string} userInfo.userId - User UUID
   * @param {string} userInfo.userName - User's display name
   * @param {string} userInfo.email - User's email
   */
  join(documentId, socketId, userInfo) {
    // Get or create document session
    if (!this.documentSessions.has(documentId)) {
      this.documentSessions.set(documentId, new Map());
    }

    const session = this.documentSessions.get(documentId);

    // Assign a random color for cursor
    const color = this._generateColor(userInfo.userId);

    const userData = {
      userId: userInfo.userId,
      userName: userInfo.userName || userInfo.email,
      email: userInfo.email,
      color,
      socketId,
      joinedAt: new Date()
    };

    session.set(socketId, userData);
    this.socketToUser.set(socketId, { ...userData, documentId });

    console.log(`User ${userInfo.userName} joined document ${documentId}`);

    return userData;
  }

  /**
   * Remove a user from a document session
   * @param {string} socketId - Socket.IO socket ID
   * @returns {Object|null} Removed user data or null
   */
  leave(socketId) {
    const userData = this.socketToUser.get(socketId);

    if (!userData) {
      return null;
    }

    const { documentId } = userData;
    const session = this.documentSessions.get(documentId);

    if (session) {
      session.delete(socketId);

      // Clean up empty sessions
      if (session.size === 0) {
        this.documentSessions.delete(documentId);
      }
    }

    this.socketToUser.delete(socketId);

    console.log(`User ${userData.userName} left document ${documentId}`);

    return userData;
  }

  /**
   * Get all active users in a document session
   * @param {string} documentId - Document UUID
   * @returns {Array} Array of user objects
   */
  getActiveUsers(documentId) {
    const session = this.documentSessions.get(documentId);

    if (!session) {
      return [];
    }

    return Array.from(session.values()).map(user => ({
      userId: user.userId,
      userName: user.userName,
      email: user.email,
      color: user.color,
      socketId: user.socketId
    }));
  }

  /**
   * Get user info by socket ID
   * @param {string} socketId - Socket.IO socket ID
   * @returns {Object|null} User data or null
   */
  getUserBySocket(socketId) {
    return this.socketToUser.get(socketId) || null;
  }

  /**
   * Get document ID for a socket
   * @param {string} socketId - Socket.IO socket ID
   * @returns {string|null} Document ID or null
   */
  getDocumentId(socketId) {
    const userData = this.socketToUser.get(socketId);
    return userData ? userData.documentId : null;
  }

  /**
   * Check if a user is in a document session
   * @param {string} documentId - Document UUID
   * @param {string} socketId - Socket.IO socket ID
   * @returns {boolean} True if user is in session
   */
  isInSession(documentId, socketId) {
    const session = this.documentSessions.get(documentId);
    return session ? session.has(socketId) : false;
  }

  /**
   * Generate a consistent color for a user based on their ID
   * @param {string} userId - User UUID
   * @returns {string} Hex color code
   */
  _generateColor(userId) {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
      '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B739', '#52B788'
    ];

    // Use userId to generate a consistent index
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = userId.charCodeAt(i) + ((hash << 5) - hash);
    }

    const index = Math.abs(hash) % colors.length;
    return colors[index];
  }

  /**
   * Get total number of active sessions
   * @returns {number} Number of active document sessions
   */
  getSessionCount() {
    return this.documentSessions.size;
  }

  /**
   * Get total number of connected users across all sessions
   * @returns {number} Total number of connected users
   */
  getTotalUsers() {
    return this.socketToUser.size;
  }
}

// Export a singleton instance
module.exports = new Session();

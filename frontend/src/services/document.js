import axios from 'axios';

const DOCUMENT_API_URL = '/api/documents';

/**
 * Document Service
 * Handles all document-related API calls
 */

/**
 * Share a document with another user
 * @param {string} documentId - Document ID
 * @param {string} userEmail - Email of user to share with
 * @param {string} accessLevel - 'editor' or 'viewer'
 * @param {string} token - JWT token
 * @returns {Promise} Permission data
 */
export const shareDocument = async (documentId, userEmail, accessLevel, token) => {
  const response = await axios.post(
    `${DOCUMENT_API_URL}/${documentId}/share`,
    { user_email: userEmail, access_level: accessLevel },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Get all permissions for a document
 * @param {string} documentId - Document ID
 * @param {string} token - JWT token
 * @returns {Promise} List of permissions
 */
export const getPermissions = async (documentId, token) => {
  const response = await axios.get(
    `${DOCUMENT_API_URL}/${documentId}/permissions`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Revoke a user's permission
 * @param {string} documentId - Document ID
 * @param {string} userId - User ID to revoke
 * @param {string} token - JWT token
 * @returns {Promise} Success message
 */
export const revokePermission = async (documentId, userId, token) => {
  const response = await axios.delete(
    `${DOCUMENT_API_URL}/${documentId}/permissions/${userId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

export default {
  shareDocument,
  getPermissions,
  revokePermission,
};

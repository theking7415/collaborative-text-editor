import axios from 'axios';

const VERSION_API_URL = '/api/versions';

/**
 * Version Service
 * Handles all version history operations
 */

/**
 * Create a new version snapshot
 * @param {string} documentId - Document ID
 * @param {string} description - Optional description
 * @param {string} token - JWT token
 * @returns {Promise} Version data
 */
export const createVersion = async (documentId, description, token) => {
  const response = await axios.post(
    `${VERSION_API_URL}/${documentId}`,
    { description },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Get all versions for a document
 * @param {string} documentId - Document ID
 * @param {string} token - JWT token
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Promise} List of versions
 */
export const getVersions = async (documentId, token, page = 1, limit = 20) => {
  const response = await axios.get(
    `${VERSION_API_URL}/${documentId}?page=${page}&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Get a specific version
 * @param {string} documentId - Document ID
 * @param {string} versionId - Version ID
 * @param {string} token - JWT token
 * @returns {Promise} Version data
 */
export const getVersion = async (documentId, versionId, token) => {
  const response = await axios.get(
    `${VERSION_API_URL}/${documentId}/${versionId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Restore document to a previous version
 * @param {string} documentId - Document ID
 * @param {string} versionId - Version ID
 * @param {string} token - JWT token
 * @returns {Promise} Restored document data
 */
export const restoreVersion = async (documentId, versionId, token) => {
  const response = await axios.post(
    `${VERSION_API_URL}/${documentId}/${versionId}/restore`,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Compare two versions
 * @param {string} documentId - Document ID
 * @param {number} version1 - First version number
 * @param {number} version2 - Second version number
 * @param {string} token - JWT token
 * @returns {Promise} Comparison data
 */
export const compareVersions = async (documentId, version1, version2, token) => {
  const response = await axios.get(
    `${VERSION_API_URL}/${documentId}/compare?version1=${version1}&version2=${version2}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

/**
 * Update version description
 * @param {string} documentId - Document ID
 * @param {string} versionId - Version ID
 * @param {string} description - New description
 * @param {string} token - JWT token
 * @returns {Promise} Updated version data
 */
export const updateVersionDescription = async (documentId, versionId, description, token) => {
  const response = await axios.patch(
    `${VERSION_API_URL}/${documentId}/${versionId}`,
    { description },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  return response.data;
};

export default {
  createVersion,
  getVersions,
  getVersion,
  restoreVersion,
  compareVersions,
  updateVersionDescription,
};

import axios from 'axios';

const EXPORT_API_URL = '/api/export';

/**
 * Export Service
 * Handles document export in various formats
 */

/**
 * Export document in specified format
 * @param {string} documentId - Document ID
 * @param {string} format - Export format (pdf, txt, md, html)
 * @param {string} token - JWT token
 * @returns {Promise<Blob>} File blob
 */
export const exportDocument = async (documentId, format, token) => {
  const response = await axios.get(
    `${EXPORT_API_URL}/${documentId}/${format}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      responseType: 'blob', // Important for file download
    }
  );
  return response.data;
};

/**
 * Trigger browser download of exported file
 * @param {Blob} blob - File blob
 * @param {string} filename - Name of the file
 */
export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

export default {
  exportDocument,
  downloadBlob,
};

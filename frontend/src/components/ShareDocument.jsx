import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { shareDocument, getPermissions, revokePermission } from '../services/document';
import './ShareDocument.css';

function ShareDocument({ documentId, onClose }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [accessLevel, setAccessLevel] = useState('editor');
  const { token } = useSelector((state) => state.auth);

  useEffect(() => {
    loadPermissions();
  }, [documentId]);

  const loadPermissions = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getPermissions(documentId, token);
      setPermissions(data.permissions || []);
    } catch (err) {
      console.error('Error loading permissions:', err);
      setError('Failed to load permissions');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!userEmail.trim()) {
      alert('Please enter an email address');
      return;
    }

    try {
      setSharing(true);
      setError(null);
      await shareDocument(documentId, userEmail.trim(), accessLevel, token);
      setUserEmail('');
      await loadPermissions();
      alert('Document shared successfully!');
    } catch (err) {
      console.error('Error sharing document:', err);
      const errorMsg = err.response?.data?.error || 'Failed to share document';
      setError(errorMsg);
      alert(errorMsg);
    } finally {
      setSharing(false);
    }
  };

  const handleRevoke = async (userId, userName) => {
    if (!confirm(`Are you sure you want to remove ${userName}'s access?`)) {
      return;
    }

    try {
      await revokePermission(documentId, userId, token);
      await loadPermissions();
      alert('Access revoked successfully');
    } catch (err) {
      console.error('Error revoking permission:', err);
      alert('Failed to revoke access');
    }
  };

  return (
    <div className="share-document-overlay">
      <div className="share-document-modal">
        <div className="share-document-header">
          <h2>Share Document</h2>
          <button onClick={onClose} className="close-button">×</button>
        </div>

        <div className="share-document-body">
          {/* Share Form */}
          <div className="share-form-section">
            <h3>Add People</h3>
            <div className="share-form">
              <input
                type="email"
                placeholder="Enter user email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleShare()}
                disabled={sharing}
              />
              <select
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value)}
                disabled={sharing}
              >
                <option value="editor">Can Edit</option>
                <option value="viewer">Can View</option>
              </select>
              <button
                onClick={handleShare}
                disabled={sharing || !userEmail.trim()}
              >
                {sharing ? 'Sharing...' : 'Share'}
              </button>
            </div>
            {error && <div className="error-message">{error}</div>}
          </div>

          {/* Permissions List */}
          <div className="permissions-list-section">
            <h3>People with Access</h3>

            {loading && <div className="loading">Loading...</div>}

            {!loading && permissions.length === 0 && (
              <div className="no-permissions">
                No one else has access to this document yet.
              </div>
            )}

            {!loading && permissions.length > 0 && (
              <div className="permissions-list">
                {permissions.map((permission) => (
                  <div key={permission.user_id} className="permission-item">
                    <div className="permission-info">
                      <div className="permission-user-name">
                        {permission.user_name || 'Unknown User'}
                      </div>
                      <div className="permission-email">
                        {permission.user_email}
                      </div>
                    </div>
                    <div className="permission-actions">
                      <span className="permission-level">
                        {permission.access_level === 'owner' && '👑 Owner'}
                        {permission.access_level === 'editor' && '✏️ Can edit'}
                        {permission.access_level === 'viewer' && '👁️ Can view'}
                      </span>
                      {permission.access_level !== 'owner' && (
                        <button
                          onClick={() => handleRevoke(permission.user_id, permission.user_name)}
                          className="revoke-button"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ShareDocument;

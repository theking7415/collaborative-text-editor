import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { getVersions, createVersion, restoreVersion } from '../services/version';
import './VersionHistory.css';

function VersionHistory({ documentId, onClose, onRestore }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [description, setDescription] = useState('');
  const { token } = useSelector((state) => state.auth);

  useEffect(() => {
    loadVersions();
  }, [documentId]);

  const loadVersions = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getVersions(documentId, token);
      setVersions(data.versions);
    } catch (err) {
      console.error('Error loading versions:', err);
      setError('Failed to load version history');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVersion = async () => {
    if (!description.trim()) {
      alert('Please enter a description for this version');
      return;
    }

    try {
      setCreating(true);
      await createVersion(documentId, description.trim(), token);
      setDescription('');
      await loadVersions();
      alert('Version created successfully!');
    } catch (err) {
      console.error('Error creating version:', err);
      alert('Failed to create version');
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (versionId, versionNumber) => {
    if (!confirm(`Are you sure you want to restore to version ${versionNumber}? This will replace the current document content.`)) {
      return;
    }

    try {
      await restoreVersion(documentId, versionId, token);
      alert('Document restored successfully! Please reload the document to see changes.');
      if (onRestore) {
        onRestore();
      }
    } catch (err) {
      console.error('Error restoring version:', err);
      alert('Failed to restore version');
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="version-history-overlay">
      <div className="version-history-modal">
        <div className="version-history-header">
          <h2>Version History</h2>
          <button onClick={onClose} className="close-button">×</button>
        </div>

        <div className="version-history-body">
          {/* Create New Version Section */}
          <div className="create-version-section">
            <h3>Create New Version</h3>
            <div className="create-version-form">
              <input
                type="text"
                placeholder="Version description (e.g., 'Added introduction section')"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleCreateVersion()}
                disabled={creating}
              />
              <button
                onClick={handleCreateVersion}
                disabled={creating || !description.trim()}
              >
                {creating ? 'Creating...' : 'Save Version'}
              </button>
            </div>
          </div>

          {/* Versions List */}
          <div className="versions-list-section">
            <h3>Previous Versions</h3>

            {loading && <div className="loading">Loading versions...</div>}

            {error && <div className="error">{error}</div>}

            {!loading && !error && versions.length === 0 && (
              <div className="no-versions">
                No versions saved yet. Create your first version above!
              </div>
            )}

            {!loading && !error && versions.length > 0 && (
              <div className="versions-list">
                {versions.map((version) => (
                  <div key={version.id} className="version-item">
                    <div className="version-info">
                      <div className="version-number">
                        Version {version.version_number}
                      </div>
                      <div className="version-description">
                        {version.description || 'No description'}
                      </div>
                      <div className="version-meta">
                        <span className="version-author">
                          by {version.author_name || 'Unknown'}
                        </span>
                        <span className="version-date">
                          {formatDate(version.created_at)}
                        </span>
                      </div>
                    </div>
                    <div className="version-actions">
                      <button
                        onClick={() => handleRestore(version.id, version.version_number)}
                        className="restore-button"
                      >
                        Restore
                      </button>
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

export default VersionHistory;

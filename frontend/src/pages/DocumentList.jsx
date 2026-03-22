import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchDocuments, createDocument, deleteDocument } from '../store/slices/documentSlice';
import { logout } from '../store/slices/authSlice';

function DocumentList() {
  const [newDocTitle, setNewDocTitle] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { documents, loading, error } = useSelector((state) => state.documents);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(fetchDocuments());
  }, [dispatch]);

  const handleCreateDocument = async (e) => {
    e.preventDefault();
    const result = await dispatch(createDocument({ title: newDocTitle }));
    if (createDocument.fulfilled.match(result)) {
      setNewDocTitle('');
      setShowCreateForm(false);
    }
  };

  const handleDeleteDocument = async (id) => {
    if (window.confirm('Are you sure you want to delete this document?')) {
      await dispatch(deleteDocument(id));
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <main role="main" style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <img
            src="/horse-logo.png"
            alt="MR Stallions Logo"
            style={{ width: '50px', height: '50px' }}
          />
          <h1 id="documents-heading" style={{ margin: 0 }}>My Documents</h1>
        </div>
        <div>
          <span style={{ marginRight: '20px' }} aria-label={`Welcome, ${user?.name}`}>Welcome, {user?.name}</span>
          <button
            onClick={handleLogout}
            aria-label="Logout from your account"
            style={{ padding: '8px 16px', cursor: 'pointer' }}
          >
            Logout
          </button>
        </div>
      </header>

      <section aria-label="Create new document" style={{ marginBottom: '20px' }}>
        {!showCreateForm ? (
          <button
            onClick={() => setShowCreateForm(true)}
            aria-label="Create new document"
            style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}
          >
            + New Document
          </button>
        ) : (
          <form onSubmit={handleCreateDocument} aria-label="New document form" style={{ display: 'flex', gap: '10px' }}>
            <label htmlFor="doc-title-input" className="sr-only">Document title</label>
            <input
              id="doc-title-input"
              type="text"
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
              placeholder="Document title"
              required
              aria-required="true"
              aria-label="Enter document title"
              style={{ flex: 1, padding: '8px', fontSize: '14px' }}
            />
            <button
              type="submit"
              aria-label="Create document"
              style={{ padding: '8px 16px', cursor: 'pointer' }}
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setNewDocTitle('');
              }}
              aria-label="Cancel creating document"
              style={{ padding: '8px 16px', cursor: 'pointer' }}
            >
              Cancel
            </button>
          </form>
        )}
      </section>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          style={{ color: '#d32f2f', marginBottom: '20px', fontWeight: 'bold' }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p role="status" aria-live="polite">Loading documents...</p>
      ) : documents.length === 0 ? (
        <p role="status">No documents yet. Create your first document!</p>
      ) : (
        <section
          aria-labelledby="documents-heading"
          aria-label={`${documents.length} document${documents.length === 1 ? '' : 's'} available`}
        >
          <div
            role="list"
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}
          >
            {documents.map((doc) => (
              <article
                key={doc.id}
                role="listitem"
                aria-labelledby={`doc-title-${doc.id}`}
                style={{
                  border: '1px solid #ddd',
                  padding: '20px',
                  borderRadius: '8px',
                  transition: 'box-shadow 0.2s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)')}
                onMouseLeave={(e) => (e.currentTarget.style.boxShadow = 'none')}
              >
                <h3
                  id={`doc-title-${doc.id}`}
                  onClick={() => navigate(`/editor/${doc.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/editor/${doc.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open document: ${doc.title}`}
                  style={{ marginBottom: '10px', cursor: 'pointer' }}
                >
                  {doc.title}
                </h3>
                <p style={{ fontSize: '12px', color: '#666', marginBottom: '10px' }}>
                  <time dateTime={doc.updated_at}>
                    Last updated: {new Date(doc.updated_at).toLocaleDateString()}
                  </time>
                </p>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={() => navigate(`/editor/${doc.id}`)}
                    aria-label={`Open ${doc.title}`}
                    style={{ flex: 1, padding: '8px', cursor: 'pointer' }}
                  >
                    Open
                  </button>
                  <button
                    onClick={() => handleDeleteDocument(doc.id)}
                    aria-label={`Delete ${doc.title}`}
                    style={{ padding: '8px 16px', cursor: 'pointer', background: '#d32f2f', color: 'white', border: 'none' }}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export default DocumentList;

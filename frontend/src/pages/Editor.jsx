import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDocument } from '../store/slices/documentSlice';
import { resetEditor } from '../store/slices/editorSlice';
import CollaborativeEditor from '../components/CollaborativeEditor';
// import SimpleEditor from '../components/SimpleEditor';
// import SocketTest from '../components/SocketTest';

function Editor() {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { currentDocument, loading, error } = useSelector((state) => state.documents);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(fetchDocument(documentId));

    // Cleanup editor state on unmount
    return () => {
      dispatch(resetEditor());
    };
  }, [dispatch, documentId]);

  if (loading) {
    return <div style={{ padding: '20px' }}>Loading document...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <p style={{ color: 'red' }}>{error}</p>
        <button onClick={() => navigate('/documents')}>Back to Documents</button>
      </div>
    );
  }

  if (!currentDocument) {
    return <div style={{ padding: '20px' }}>Document not found</div>;
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ padding: '10px 20px', borderBottom: '1px solid #ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <button onClick={() => navigate('/documents')} style={{ marginRight: '20px', cursor: 'pointer' }}>
            ← Back
          </button>
        </div>
        <div>
          <span style={{ marginRight: '20px' }}>Editing as: {user?.name}</span>
        </div>
      </div>

      {/* Collaborative Editor */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <CollaborativeEditor documentId={documentId} />
      </div>
    </div>
  );
}

export default Editor;

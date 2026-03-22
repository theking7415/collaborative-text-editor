import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import axios from 'axios';

function SimpleEditor({ documentId }) {
  const dispatch = useDispatch();
  const quillRef = useRef(null);
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const { token } = useSelector((state) => state.auth);

  // Load document on mount
  useEffect(() => {
    const loadDocument = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`/api/documents/${documentId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setTitle(response.data.document.title);
        setContent(response.data.document.content || '');
        setLoading(false);
      } catch (err) {
        console.error('Error loading document:', err);
        setError(err.response?.data?.error || 'Failed to load document');
        setLoading(false);
      }
    };

    loadDocument();
  }, [documentId, token]);

  // Handle content changes
  const handleContentChange = (value) => {
    setContent(value);
  };

  // Save document
  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);

      await axios.put(
        `/api/documents/${documentId}`,
        {
          title,
          content,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setLastSaved(new Date().toLocaleTimeString());
      setSaving(false);
    } catch (err) {
      console.error('Error saving document:', err);
      setError(err.response?.data?.error || 'Failed to save document');
      setSaving(false);
    }
  };

  // Auto-save every 30 seconds if there are changes
  useEffect(() => {
    const autoSaveInterval = setInterval(() => {
      if (content && !saving) {
        handleSave();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(autoSaveInterval);
  }, [content, saving]);

  // Quill modules configuration
  const modules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ list: 'ordered' }, { list: 'bullet' }],
      [{ color: [] }, { background: [] }],
      [{ align: [] }],
      ['link', 'image'],
      ['clean'],
    ],
  };

  const formats = [
    'header',
    'bold',
    'italic',
    'underline',
    'strike',
    'list',
    'bullet',
    'color',
    'background',
    'align',
    'link',
    'image',
  ];

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p>Loading document...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <div style={{ color: 'red', marginBottom: '10px' }}>Error: {error}</div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Toolbar */}
      <div
        style={{
          padding: '15px 20px',
          borderBottom: '1px solid #ddd',
          background: '#f8f9fa',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ flex: 1 }}>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              fontSize: '18px',
              fontWeight: 'bold',
              border: 'none',
              background: 'transparent',
              width: '100%',
              outline: 'none',
            }}
            placeholder="Document title"
          />
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {lastSaved && (
            <span style={{ fontSize: '12px', color: '#666' }}>
              Last saved: {lastSaved}
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '8px 16px',
              background: saving ? '#ccc' : '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: saving ? 'not-allowed' : 'pointer',
              fontSize: '14px',
            }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Editor */}
      <div style={{ flex: 1, overflow: 'auto', background: 'white' }}>
        <ReactQuill
          ref={quillRef}
          value={content}
          onChange={handleContentChange}
          modules={modules}
          formats={formats}
          theme="snow"
          style={{ height: 'calc(100% - 42px)' }}
        />
      </div>
    </div>
  );
}

export default SimpleEditor;

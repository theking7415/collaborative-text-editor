import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ReactQuill from 'react-quill';
import 'quill/dist/quill.snow.css';
import {
  setContent,
  updateContent,
  setActiveUsers,
  addUser,
  removeUser,
  updateCursor,
  setJoined,
  setConnected,
  setError,
} from '../store/slices/editorSlice';
import { connectSocket, joinDocument, leaveDocument, sendOperation, sendCursor, saveSnapshot } from '../services/socket';
import VersionHistory from './VersionHistory';
import ShareDocument from './ShareDocument';
import FindReplace from './FindReplace';
import Comments from './Comments';
import { exportDocument, downloadBlob } from '../services/export';

function CollaborativeEditor({ documentId }) {
  const dispatch = useDispatch();
  const quillRef = useRef(null);
  const [localContent, setLocalContent] = useState('');
  const [isInitialized, setIsInitialized] = useState(false);
  const hasInitialized = useRef(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showShareDocument, setShowShareDocument] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { content, version, activeUsers, cursors, isJoined, isConnected, error } = useSelector(
    (state) => state.editor
  );
  const { token } = useSelector((state) => state.auth);

  // Register custom font sizes and font families once
  useEffect(() => {
    const registerCustomFormats = async () => {
      try {
        const Quill = (await import('react-quill')).Quill;

        // Register custom font sizes
        const Size = Quill.import('attributors/style/size');
        Size.whitelist = ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '20pt', '22pt', '24pt', '26pt', '28pt', '36pt', '48pt', '72pt'];
        Quill.register(Size, true);

        // Register custom font families
        const Font = Quill.import('attributors/style/font');
        Font.whitelist = [
          'arial',
          'helvetica',
          'times-new-roman',
          'courier-new',
          'georgia',
          'verdana',
          'comic-sans',
          'impact',
          'trebuchet',
          'palatino',
          'garamond',
          'bookman',
          'tahoma',
          'lucida'
        ];
        Quill.register(Font, true);
      } catch (error) {
        console.error('Failed to register custom formats:', error);
      }
    };
    registerCustomFormats();
  }, []);

  // Initialize socket connection and join document
  useEffect(() => {
    if (hasInitialized.current) return;
    console.log('[CollaborativeEditor] Initializing with documentId:', documentId);
    let mounted = true;

    const initializeEditor = async () => {
      hasInitialized.current = true;
      try {
        console.log('[CollaborativeEditor] Connecting to socket...');
        // Connect to WebSocket
        const socket = connectSocket();

        // Wait for socket to connect before proceeding
        await new Promise((resolve, reject) => {
          if (socket.connected) {
            console.log('[Socket] Already connected');
            resolve();
            return;
          }

          socket.once('connect', () => {
            console.log('[Socket] Connected successfully');
            if (mounted) dispatch(setConnected(true));
            resolve();
          });

          socket.once('connect_error', (error) => {
            console.error('[Socket] Connection error:', error);
            if (mounted) dispatch(setError('Failed to connect to collaboration server'));
            reject(error);
          });

          // Timeout after 10 seconds
          setTimeout(() => reject(new Error('Connection timeout')), 10000);
        });

        // Set up disconnect handler after connection
        socket.on('disconnect', () => {
          console.log('[Socket] Disconnected');
          if (mounted) {
            dispatch(setConnected(false));
            dispatch(setJoined(false));
          }
        });

        // Now join document session (socket is guaranteed to be connected)
        console.log('[CollaborativeEditor] Joining document session...');
        const data = await joinDocument(documentId, token);
        console.log('[CollaborativeEditor] Joined document successfully:', data);

        // Update state immediately - don't check mounted flag here
        // React will handle cleanup if component unmounts
        console.log('[CollaborativeEditor] Setting content and state...');
        dispatch(setContent({ content: data.content, version: data.version }));
        dispatch(setActiveUsers(data.activeUsers || []));
        dispatch(setJoined(true));
        setLocalContent(data.content);
        setIsInitialized(true);
        console.log('[CollaborativeEditor] State updated - isInitialized set to true');

        // Listen for operations from other users
        socket.on('operation', (data) => {
          console.log('Received operation:', data);
          handleRemoteOperation(data);
        });

        // Listen for cursor updates
        socket.on('cursor', (data) => {
          console.log('Received cursor update:', data);
          dispatch(updateCursor(data));
        });

        // Listen for presence updates
        socket.on('presence', (data) => {
          console.log('Presence update:', data);
          if (data.action === 'joined') {
            dispatch(addUser({ userId: data.userId, userName: data.userName, color: data.color }));
          } else if (data.action === 'left') {
            dispatch(removeUser(data.userId));
          }
        });

        // Listen for errors
        socket.on('error', (error) => {
          console.error('Socket error:', error);
          dispatch(setError(error.message));
        });

        // Listen for version restore events
        socket.on('version-restored', (data) => {
          console.log('[Version Restored] Received:', data);
          const quill = quillRef.current?.getEditor();
          if (quill && data.documentId === documentId) {
            try {
              // Try to parse as Delta JSON first
              const delta = JSON.parse(data.content);
              quill.setContents(delta, 'silent');
              console.log('[Version Restored] Applied Delta content');
            } catch (e) {
              // If not JSON, treat as HTML
              quill.root.innerHTML = data.content;
              console.log('[Version Restored] Applied HTML content');
            }
            alert(`Document restored to version ${data.versionNumber}`);
          }
        });
      } catch (error) {
        console.error('[CollaborativeEditor] Failed to initialize:', error);
        dispatch(setError(error.message || 'Failed to initialize editor'));
        dispatch(setConnected(false));
        dispatch(setJoined(false));
      }
    };

    initializeEditor();

    // Cleanup on unmount ONLY (not on re-render)
    return () => {
      mounted = false;
      // DO NOT reset hasInitialized here - it causes re-initialization loop
      // hasInitialized should only be reset on actual unmount
      leaveDocument(documentId);
      dispatch(setJoined(false));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run only once on mount

  // Handle remote operations from other users
  const handleRemoteOperation = (data) => {
    const { operation, version: newVersion } = data;
    const quill = quillRef.current?.getEditor();

    if (!quill) return;

    // Disable local change handler temporarily
    quill.off('text-change');

    try {
      if (operation.type === 'insert') {
        // Insert text with formatting attributes
        quill.insertText(operation.position, operation.content, operation.attributes || {}, 'silent');
      } else if (operation.type === 'delete') {
        // Delete operation
        quill.deleteText(operation.position, operation.length, 'silent');
      } else if (operation.type === 'format') {
        // Apply formatting to existing text
        quill.formatText(operation.position, operation.length, operation.attributes, 'silent');
      }

      const newContent = quill.getText();
      const fullDelta = quill.getContents();
      setLocalContent(JSON.stringify(fullDelta));
      dispatch(updateContent(newContent));
    } finally {
      // Re-enable local change handler
      setupTextChangeHandler(quill);
    }
  };

  // Setup text change handler
  const setupTextChangeHandler = (quill) => {
    quill.on('text-change', (delta, oldDelta, source) => {
      if (source === 'user') {
        handleLocalChange(delta);
      }
    });
  };

  // Handle local text changes
  const handleLocalChange = (delta) => {
    console.log('[Local Change] Full delta:', JSON.stringify(delta));

    const quill = quillRef.current?.getEditor();
    if (!quill) return;

    // Get current selection to track formatting context
    const range = quill.getSelection();
    const currentFormat = range ? quill.getFormat(range) : {};
    console.log('[Local Change] Current format at cursor:', currentFormat);

    // Convert delta to simple operations for OT engine
    // CRITICAL FIX: Calculate absolute positions correctly by tracking cumulative position
    let currentPosition = 0;

    delta.ops.forEach((op, index) => {
      console.log(`[Local Change] Processing op ${index} at position ${currentPosition}:`, JSON.stringify(op));

      if (op.retain) {
        // Retain means "skip this many characters"
        currentPosition += op.retain;

        // Check if this is a formatting operation (retain with attributes)
        if (op.attributes) {
          // Formatting operation - user selected text and applied formatting
          const operation = {
            type: 'format',
            position: currentPosition - op.retain, // Format starts at beginning of retain
            length: op.retain,
            attributes: op.attributes
          };
          console.log('[Local Change] Sending format operation:', JSON.stringify(operation));
          sendOperation(documentId, operation);
        } else {
          console.log('[Local Change] Retain operation without attributes (skipping):', JSON.stringify(op));
        }
      } else if (op.insert && typeof op.insert === 'string') {
        // Insert operation - content is inserted at currentPosition
        const operation = {
          type: 'insert',
          position: currentPosition,
          content: op.insert,
          attributes: op.attributes || {}
        };
        console.log('[Local Change] Sending insert operation:', JSON.stringify(operation));
        sendOperation(documentId, operation);

        // Update position for next operation
        currentPosition += op.insert.length;
      } else if (op.delete) {
        // Delete operation - deletes at currentPosition (position doesn't advance)
        const operation = {
          type: 'delete',
          position: currentPosition,
          length: op.delete
        };
        console.log('[Local Change] Sending delete operation:', JSON.stringify(operation));
        sendOperation(documentId, operation);
        // Note: currentPosition doesn't change after delete because content was removed
      }
    });

    // Update local content
    const newContent = quill.getText();
    const fullDelta = quill.getContents();
    console.log('[Local Change] Full document delta:', JSON.stringify(fullDelta).substring(0, 300));
    setLocalContent(JSON.stringify(fullDelta));
    dispatch(updateContent(newContent));

    // Send cursor update after typing
    if (range) {
      sendCursor(documentId, range.index, { start: range.index, end: range.index + range.length });
    }
  };

  // Handle cursor/selection changes
  // Handle document export
  const handleExport = async (format) => {
    try {
      setExporting(true);
      setShowExportMenu(false);

      const blob = await exportDocument(documentId, format, token);
      const document = await fetch(`/api/documents/${documentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => res.json());

      const filename = `${document.document.title}.${format}`;
      downloadBlob(blob, filename);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export document');
    } finally {
      setExporting(false);
    }
  };

  const handleSelectionChange = (range, oldRange, source) => {
    if (range && source === 'user') {
      sendCursor(documentId, range.index, { start: range.index, end: range.index + range.length });
    }
  };

  // Quill modules configuration
  const modules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      [{ font: ['arial', 'helvetica', 'times-new-roman', 'courier-new', 'georgia', 'verdana', 'comic-sans', 'impact', 'trebuchet', 'palatino', 'garamond', 'bookman', 'tahoma', 'lucida'] }],
      [{ size: ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '20pt', '22pt', '24pt', '26pt', '28pt', '36pt', '48pt', '72pt'] }],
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
    'font',
    'size',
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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl/Cmd + F to open find and replace
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        setShowFindReplace(true);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Periodically save HTML snapshot to database
  useEffect(() => {
    if (!isInitialized || !quillRef.current) return;

    const interval = setInterval(() => {
      const quill = quillRef.current?.getEditor();
      if (quill) {
        // Get HTML content from Quill editor (NOT Delta JSON!)
        const htmlContent = quill.root.innerHTML;
        console.log('[Snapshot] Saving HTML content:', htmlContent.substring(0, 200));
        saveSnapshot(documentId, htmlContent);
      }
    }, 10000); // Save every 10 seconds (increased from 3 to reduce database load)

    return () => clearInterval(interval);
  }, [isInitialized, documentId]);

  // Initialize Quill editor after mount
  useEffect(() => {
    if (isInitialized && quillRef.current) {
      const quill = quillRef.current.getEditor();

      // Set initial content
      if (localContent) {
        try {
          // Try to parse as Delta JSON first
          const delta = JSON.parse(localContent);
          quill.setContents(delta, 'silent');
        } catch (e) {
          // If not JSON, treat as HTML (legacy)
          quill.root.innerHTML = localContent;
        }
      }

      // Add tooltips to toolbar buttons
      const toolbar = quill.getModule('toolbar').container;
      const tooltips = {
        '.ql-bold': 'Bold',
        '.ql-italic': 'Italic',
        '.ql-underline': 'Underline',
        '.ql-strike': 'Strikethrough',
        '.ql-header[value="1"]': 'Heading 1',
        '.ql-header[value="2"]': 'Heading 2',
        '.ql-header[value="3"]': 'Heading 3',
        '.ql-list[value="ordered"]': 'Numbered List',
        '.ql-list[value="bullet"]': 'Bullet List',
        '.ql-color': 'Text Color',
        '.ql-background': 'Background Color',
        '.ql-align': 'Text Align',
        '.ql-link': 'Insert Link',
        '.ql-image': 'Insert Image',
        '.ql-clean': 'Clear Formatting',
      };

      Object.entries(tooltips).forEach(([selector, title]) => {
        const button = toolbar.querySelector(selector);
        if (button) {
          button.setAttribute('title', title);
        }
      });

      setupTextChangeHandler(quill);
      quill.on('selection-change', handleSelectionChange);

      return () => {
        quill.off('text-change');
        quill.off('selection-change');
      };
    }
  }, [isInitialized]);

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <div style={{ color: 'red', marginBottom: '10px' }}>
          Error: {error}
        </div>
        <div style={{ color: '#666', fontSize: '14px' }}>
          <p>Debug info:</p>
          <p>Connected: {isConnected ? 'Yes' : 'No'}</p>
          <p>Joined: {isJoined ? 'Yes' : 'No'}</p>
          <p>Document ID: {documentId}</p>
        </div>
      </div>
    );
  }

  if (!isJoined || !isInitialized) {
    return (
      <div style={{ padding: '20px' }}>
        <p>{!isConnected ? 'Connecting to server...' : 'Loading document...'}</p>
        <p style={{ fontSize: '12px', color: '#666', marginTop: '10px' }}>
          {!isConnected && 'Server: http://localhost:3003'}
          {isConnected && !isJoined && `Document ID: ${documentId}`}
        </p>
        <div style={{ marginTop: '20px', fontSize: '11px', color: '#999', fontFamily: 'monospace' }}>
          <div>Debug Info:</div>
          <div>isConnected: {String(isConnected)}</div>
          <div>isJoined: {String(isJoined)}</div>
          <div>isInitialized: {String(isInitialized)}</div>
          <div>error: {error || 'none'}</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Active users bar */}
      <div style={{
        padding: '10px 20px',
        borderBottom: '1px solid #333',
        background: '#0a0a0a',
        color: '#e0e0e0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div>
          <strong style={{ color: '#e0e0e0' }}>Active Users:</strong>{' '}
          {activeUsers.length === 0 ? (
            <span style={{ color: '#888' }}>Just you</span>
          ) : (
            activeUsers.map((user) => (
              <span
                key={user.userId}
                style={{
                  marginLeft: '10px',
                  padding: '4px 8px',
                  background: user.color || '#ccc',
                  borderRadius: '4px',
                  color: 'white',
                  fontSize: '12px',
                  fontWeight: '500',
                }}
              >
                {user.userName}
              </span>
            ))
          )}
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => setShowShareDocument(true)}
            style={{
              padding: '6px 16px',
              background: '#4ECDC4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            Share
          </button>
          <button
            onClick={() => setShowVersionHistory(true)}
            style={{
              padding: '6px 16px',
              background: '#4ECDC4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            Version History
          </button>
          <button
            onClick={() => setShowFindReplace(true)}
            style={{
              padding: '6px 16px',
              background: '#4ECDC4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
            title="Find and Replace (Ctrl+F)"
          >
            Find
          </button>
          <button
            onClick={() => setShowComments(true)}
            style={{
              padding: '6px 16px',
              background: '#4ECDC4',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
            aria-label="View and add comments"
          >
            Comments
          </button>
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={exporting}
              style={{
                padding: '6px 16px',
                background: '#4ECDC4',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: exporting ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: 'bold',
                opacity: exporting ? 0.6 : 1
              }}
            >
              {exporting ? 'Exporting...' : 'Export ▼'}
            </button>
            {showExportMenu && (
              <div style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '4px',
                background: '#1a1a1a',
                border: '1px solid #444',
                borderRadius: '4px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                zIndex: 1000,
                minWidth: '120px'
              }}>
                {['docx', 'html', 'md', 'txt'].map(format => (
                  <button
                    key={format}
                    onClick={() => handleExport(format)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: '10px 16px',
                      background: 'transparent',
                      color: '#e0e0e0',
                      border: 'none',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '14px',
                      borderBottom: format === 'txt' ? 'none' : '1px solid #333'
                    }}
                    onMouseEnter={(e) => e.target.style.background = '#2a2a2a'}
                    onMouseLeave={(e) => e.target.style.background = 'transparent'}
                  >
                    {format === 'docx' ? 'DOCX (Word)' : format.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quill editor */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        <ReactQuill
          ref={quillRef}
          defaultValue={localContent}
          modules={modules}
          formats={formats}
          theme="snow"
          style={{ height: 'calc(100% - 42px)' }}
        />
      </div>

      {/* Cursors overlay - render inside Quill editor */}
      {isInitialized && quillRef.current && Object.entries(cursors).map(([userId, cursorData]) => {
        const quill = quillRef.current.getEditor();
        const bounds = quill.getBounds(cursorData.position || 0);
        const editorContainer = quill.container.getBoundingClientRect();

        return (
          <div
            key={userId}
            style={{
              position: 'absolute',
              left: `${bounds.left}px`,
              top: `${bounds.top + editorContainer.top}px`,
              pointerEvents: 'none',
              zIndex: 1000,
            }}
          >
            <div
              style={{
                width: '2px',
                height: `${bounds.height}px`,
                backgroundColor: activeUsers.find(u => u.userId === userId)?.color || '#ff0000',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '-20px',
                left: '0',
                backgroundColor: activeUsers.find(u => u.userId === userId)?.color || '#ff0000',
                color: 'white',
                padding: '2px 6px',
                borderRadius: '3px',
                fontSize: '11px',
                whiteSpace: 'nowrap',
              }}
            >
              {activeUsers.find(u => u.userId === userId)?.userName || 'User'}
            </div>
          </div>
        );
      })}

      {/* Version History Modal */}
      {showVersionHistory && (
        <VersionHistory
          documentId={documentId}
          onClose={() => setShowVersionHistory(false)}
          onRestore={() => {
            setShowVersionHistory(false);
            window.location.reload(); // Reload to get the restored content
          }}
        />
      )}

      {/* Share Document Modal */}
      {showShareDocument && (
        <ShareDocument
          documentId={documentId}
          onClose={() => setShowShareDocument(false)}
        />
      )}

      {/* Find and Replace Panel */}
      {showFindReplace && (
        <FindReplace
          quillRef={quillRef}
          onClose={() => setShowFindReplace(false)}
        />
      )}

      {/* Comments Panel */}
      <Comments
        documentId={documentId}
        isVisible={showComments}
        onClose={() => setShowComments(false)}
      />
    </div>
  );
}

export default CollaborativeEditor;

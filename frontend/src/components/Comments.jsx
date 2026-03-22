import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';

const API_URL = '/api';

function Comments({ documentId, isVisible, onClose }) {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { token } = useSelector((state) => state.auth);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (isVisible && documentId) {
      fetchComments();
    }
  }, [isVisible, documentId]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/documents/${documentId}/comments`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setComments(response.data.comments || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching comments:', err);
      setError('Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const response = await axios.post(
        `${API_URL}/documents/${documentId}/comments`,
        { content: newComment },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      setComments([...comments, response.data.comment]);
      setNewComment('');
      setError(null);
    } catch (err) {
      console.error('Error adding comment:', err);
      setError('Failed to add comment');
    }
  };

  const handleEditComment = async (commentId) => {
    if (!editingContent.trim()) return;

    try {
      const response = await axios.put(
        `${API_URL}/documents/${documentId}/comments/${commentId}`,
        { content: editingContent },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      setComments(comments.map(c => c.id === commentId ? response.data.comment : c));
      setEditingId(null);
      setEditingContent('');
      setError(null);
    } catch (err) {
      console.error('Error editing comment:', err);
      setError('Failed to edit comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Are you sure you want to delete this comment?')) return;

    try {
      await axios.delete(`${API_URL}/documents/${documentId}/comments/${commentId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setComments(comments.filter(c => c.id !== commentId));
      setError(null);
    } catch (err) {
      console.error('Error deleting comment:', err);
      setError('Failed to delete comment');
    }
  };

  if (!isVisible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        width: '350px',
        background: '#1a1a1a',
        borderLeft: '1px solid #333',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1000
      }}
      role="complementary"
      aria-label="Document comments"
    >
      {/* Header */}
      <div style={{ padding: '20px', borderBottom: '1px solid #333', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, color: '#e0e0e0' }}>Comments ({comments.length})</h3>
        <button
          onClick={onClose}
          aria-label="Close comments panel"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#e0e0e0',
            fontSize: '24px',
            cursor: 'pointer',
            padding: '0 8px'
          }}
        >
          ×
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          style={{
            padding: '12px',
            background: '#b71c1c',
            color: '#ffcdd2',
            margin: '16px',
            borderRadius: '4px'
          }}
        >
          {error}
        </div>
      )}

      {/* Comments list */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px'
        }}
        role="list"
        aria-label="List of comments"
      >
        {loading ? (
          <p style={{ color: '#b0b0b0', textAlign: 'center' }}>Loading comments...</p>
        ) : comments.length === 0 ? (
          <p style={{ color: '#b0b0b0', textAlign: 'center' }}>No comments yet. Be the first to comment!</p>
        ) : (
          comments.map((comment) => (
            <div
              key={comment.id}
              role="listitem"
              style={{
                background: '#2a2a2a',
                padding: '12px',
                marginBottom: '12px',
                borderRadius: '8px',
                border: '1px solid #333'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <strong style={{ color: '#4CAF50', fontSize: '14px' }}>{comment.user_name}</strong>
                <span style={{ fontSize: '12px', color: '#666' }}>
                  {new Date(comment.created_at).toLocaleString()}
                </span>
              </div>

              {editingId === comment.id ? (
                <div>
                  <textarea
                    value={editingContent}
                    onChange={(e) => setEditingContent(e.target.value)}
                    aria-label="Edit comment text"
                    style={{
                      width: '100%',
                      minHeight: '60px',
                      padding: '8px',
                      background: '#1a1a1a',
                      border: '1px solid #666',
                      borderRadius: '4px',
                      color: '#e0e0e0',
                      fontSize: '14px',
                      marginBottom: '8px',
                      resize: 'vertical'
                    }}
                  />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => handleEditComment(comment.id)}
                      aria-label="Save edited comment"
                      style={{ flex: 1, padding: '6px', fontSize: '12px' }}
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null);
                        setEditingContent('');
                      }}
                      aria-label="Cancel editing"
                      style={{ flex: 1, padding: '6px', fontSize: '12px', background: '#666' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p style={{ color: '#e0e0e0', margin: '8px 0', fontSize: '14px', lineHeight: '1.5' }}>
                    {comment.content}
                  </p>
                  {comment.user_id === user?.userId && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <button
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditingContent(comment.content);
                        }}
                        aria-label={`Edit comment by ${comment.user_name}`}
                        style={{
                          padding: '4px 12px',
                          fontSize: '12px',
                          background: '#4CAF50',
                          minHeight: '32px'
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        aria-label={`Delete comment by ${comment.user_name}`}
                        style={{
                          padding: '4px 12px',
                          fontSize: '12px',
                          background: '#d32f2f',
                          minHeight: '32px'
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add comment form */}
      <form
        onSubmit={handleAddComment}
        style={{
          padding: '16px',
          borderTop: '1px solid #333'
        }}
        aria-label="Add new comment form"
      >
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          aria-label="New comment text"
          aria-required="true"
          style={{
            width: '100%',
            minHeight: '80px',
            padding: '12px',
            background: '#2a2a2a',
            border: '1px solid #666',
            borderRadius: '8px',
            color: '#e0e0e0',
            fontSize: '14px',
            marginBottom: '12px',
            resize: 'vertical'
          }}
        />
        <button
          type="submit"
          disabled={!newComment.trim()}
          aria-label="Submit new comment"
          style={{
            width: '100%',
            padding: '10px',
            fontSize: '14px',
            cursor: newComment.trim() ? 'pointer' : 'not-allowed',
            opacity: newComment.trim() ? 1 : 0.5
          }}
        >
          Add Comment
        </button>
      </form>
    </div>
  );
}

export default Comments;

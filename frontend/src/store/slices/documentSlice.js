import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

const initialState = {
  documents: [],
  currentDocument: null,
  loading: false,
  error: null,
};

// Helper to get auth headers
const getAuthHeaders = (getState) => {
  const token = getState().auth.token;
  return { Authorization: `Bearer ${token}` };
};

// Async thunks
export const fetchDocuments = createAsyncThunk(
  'documents/fetchAll',
  async (_, { getState, rejectWithValue }) => {
    try {
      const response = await axios.get('/api/documents', {
        headers: getAuthHeaders(getState),
      });
      return response.data.documents;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch documents');
    }
  }
);

export const fetchDocument = createAsyncThunk(
  'documents/fetchOne',
  async (documentId, { getState, rejectWithValue }) => {
    try {
      const response = await axios.get(`/api/documents/${documentId}`, {
        headers: getAuthHeaders(getState),
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to fetch document');
    }
  }
);

export const createDocument = createAsyncThunk(
  'documents/create',
  async (documentData, { getState, rejectWithValue }) => {
    try {
      const response = await axios.post('/api/documents', documentData, {
        headers: getAuthHeaders(getState),
      });
      return response.data.document;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to create document');
    }
  }
);

export const updateDocument = createAsyncThunk(
  'documents/update',
  async ({ documentId, data }, { getState, rejectWithValue }) => {
    try {
      const response = await axios.put(`/api/documents/${documentId}`, data, {
        headers: getAuthHeaders(getState),
      });
      return response.data.document;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to update document');
    }
  }
);

export const deleteDocument = createAsyncThunk(
  'documents/delete',
  async (documentId, { getState, rejectWithValue }) => {
    try {
      await axios.delete(`/api/documents/${documentId}`, {
        headers: getAuthHeaders(getState),
      });
      return documentId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to delete document');
    }
  }
);

export const shareDocument = createAsyncThunk(
  'documents/share',
  async ({ documentId, email, accessLevel }, { getState, rejectWithValue }) => {
    try {
      const response = await axios.post(
        `/api/documents/${documentId}/share`,
        { user_email: email, access_level: accessLevel },
        { headers: getAuthHeaders(getState) }
      );
      return response.data.permission;
    } catch (error) {
      return rejectWithValue(error.response?.data?.error || 'Failed to share document');
    }
  }
);

const documentSlice = createSlice({
  name: 'documents',
  initialState,
  reducers: {
    clearCurrentDocument: (state) => {
      state.currentDocument = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch all documents
      .addCase(fetchDocuments.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.documents = action.payload;
      })
      .addCase(fetchDocuments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch single document
      .addCase(fetchDocument.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDocument.fulfilled, (state, action) => {
        state.loading = false;
        state.currentDocument = action.payload.document;
      })
      .addCase(fetchDocument.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create document
      .addCase(createDocument.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createDocument.fulfilled, (state, action) => {
        state.loading = false;
        state.documents.unshift(action.payload);
      })
      .addCase(createDocument.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update document
      .addCase(updateDocument.fulfilled, (state, action) => {
        const index = state.documents.findIndex((doc) => doc.id === action.payload.id);
        if (index !== -1) {
          state.documents[index] = action.payload;
        }
        if (state.currentDocument?.id === action.payload.id) {
          state.currentDocument = action.payload;
        }
      })
      // Delete document
      .addCase(deleteDocument.fulfilled, (state, action) => {
        state.documents = state.documents.filter((doc) => doc.id !== action.payload);
        if (state.currentDocument?.id === action.payload) {
          state.currentDocument = null;
        }
      });
  },
});

export const { clearCurrentDocument, clearError } = documentSlice.actions;
export default documentSlice.reducer;

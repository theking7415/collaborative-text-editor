import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  socket: null,
  isConnected: false,
  activeUsers: [],
  content: '',
  version: 0,
  pendingOperations: [],
  cursors: {}, // userId -> {position, color, userName}
  isJoined: false,
  error: null,
};

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    setSocket: (state, action) => {
      state.socket = action.payload;
    },
    setConnected: (state, action) => {
      state.isConnected = action.payload;
    },
    setJoined: (state, action) => {
      state.isJoined = action.payload;
      if (action.payload === false) {
        // Reset state when leaving
        state.activeUsers = [];
        state.content = '';
        state.version = 0;
        state.pendingOperations = [];
        state.cursors = {};
      }
    },
    setContent: (state, action) => {
      state.content = action.payload.content;
      state.version = action.payload.version;
    },
    updateContent: (state, action) => {
      state.content = action.payload;
    },
    setActiveUsers: (state, action) => {
      state.activeUsers = action.payload;
    },
    addUser: (state, action) => {
      const user = action.payload;
      if (!state.activeUsers.find((u) => u.userId === user.userId)) {
        state.activeUsers.push(user);
      }
    },
    removeUser: (state, action) => {
      const userId = action.payload;
      state.activeUsers = state.activeUsers.filter((u) => u.userId !== userId);
      delete state.cursors[userId];
    },
    addPendingOperation: (state, action) => {
      state.pendingOperations.push(action.payload);
    },
    removePendingOperation: (state, action) => {
      const opId = action.payload;
      state.pendingOperations = state.pendingOperations.filter((op) => op.id !== opId);
    },
    updateCursor: (state, action) => {
      const { userId, position, color, userName } = action.payload;
      state.cursors[userId] = { position, color, userName };
    },
    removeCursor: (state, action) => {
      delete state.cursors[action.payload];
    },
    incrementVersion: (state) => {
      state.version += 1;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    resetEditor: (state) => {
      return initialState;
    },
  },
});

export const {
  setSocket,
  setConnected,
  setJoined,
  setContent,
  updateContent,
  setActiveUsers,
  addUser,
  removeUser,
  addPendingOperation,
  removePendingOperation,
  updateCursor,
  removeCursor,
  incrementVersion,
  setError,
  clearError,
  resetEditor,
} = editorSlice.actions;

export default editorSlice.reducer;

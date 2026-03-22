# Collaborative Text Editor - Technical Documentation

**Version:** 1.0.0
**Team:** MR Stallions
**Course:** CS-3810: Design Practices in Computer Science

This document provides comprehensive technical documentation for the Collaborative Text Editor project, including architecture details, API specifications, database schema, and implementation notes.

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Database Schema](#database-schema)
3. [API Documentation](#api-documentation)
4. [Operational Transformation](#operational-transformation)
5. [Authentication & Authorization](#authentication--authorization)
6. [Frontend Architecture](#frontend-architecture)

---

## System Architecture

### Overview

The Collaborative Text Editor uses a **microservices architecture** where each service has a single, well-defined responsibility. Services communicate via RESTful APIs and WebSockets.


### Service Descriptions

#### 1. Frontend (React + Vite)
- **Port:** 5173
- **Technology:** React 18, Vite, Redux Toolkit
- **Responsibilities:**
  - User interface rendering
  - Client-side state management
  - WebSocket connection management
  - API communication
  - Rich text editing

#### 2. Auth Service
- **Port:** 3001
- **Technology:** Node.js, Express, JWT, Bcrypt
- **Responsibilities:**
  - User registration
  - User login
  - JWT token generation
  - Token validation
  - Password hashing
- **Dependencies:** PostgreSQL

#### 3. Document Service
- **Port:** 3002
- **Technology:** Node.js, Express, Docx library
- **Responsibilities:**
  - Document CRUD operations
  - Permission management
  - Document sharing
  - Export to DOCX/HTML/MD/TXT
  - Comment management
- **Dependencies:** PostgreSQL

#### 4. Sync Service
- **Port:** 3003
- **Technology:** Node.js, Express, Socket.IO
- **Responsibilities:**
  - Real-time WebSocket connections
  - Operational Transformation
  - Cursor synchronization
  - User presence tracking
  - Operation broadcasting
- **Dependencies:** PostgreSQL, Redis

#### 5. Version Service
- **Port:** 3004
- **Technology:** Node.js, Express
- **Responsibilities:**
  - Version snapshots
  - Version history
  - Version comparison
  - Document restoration
- **Dependencies:** PostgreSQL

---

## Database Schema

### PostgreSQL Tables

#### users
Stores user account information.

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    avatar VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
```

**Fields:**
- `id` - Unique user identifier (UUID)
- `email` - User email address (unique, used for login)
- `password_hash` - Bcrypt hashed password
- `name` - User display name
- `avatar` - URL to user avatar image
- `created_at` - Account creation timestamp
- `updated_at` - Last update timestamp

#### documents
Stores document content and metadata.

```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    content TEXT,
    owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
    version INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_documents_owner ON documents(owner_id);
CREATE INDEX idx_documents_updated ON documents(updated_at DESC);
```

**Fields:**
- `id` - Unique document identifier
- `title` - Document title
- `content` - Document content (HTML format from Quill)
- `owner_id` - Foreign key to users table
- `version` - Current version number
- `created_at` - Document creation timestamp
- `updated_at` - Last modification timestamp

#### permissions
Manages document access control.

```sql
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    access_level VARCHAR(20) NOT NULL CHECK (
        access_level IN ('owner', 'editor', 'viewer')
    ),
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(document_id, user_id)
);

CREATE INDEX idx_permissions_user ON permissions(user_id);
CREATE INDEX idx_permissions_document ON permissions(document_id);
```

**Access Levels:**
- `owner` - Full control (read, write, delete, share)
- `editor` - Read and write access
- `viewer` - Read-only access

#### operations
Stores Operational Transformation operations.

```sql
CREATE TABLE operations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    operation_type VARCHAR(20) NOT NULL,
    position INTEGER,
    content TEXT,
    version INTEGER NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_operations_document ON operations(document_id, version);
```

**Fields:**
- `operation_type` - 'insert' or 'delete'
- `position` - Character position in document
- `content` - Text content (for insert operations)
- `version` - Document version at time of operation

#### versions
Stores document version snapshots.

```sql
CREATE TABLE versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    content TEXT,
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    description VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(document_id, version_number)
);

CREATE INDEX idx_versions_document ON versions(document_id, version_number DESC);
```

#### comments
Stores document comments.

```sql
CREATE TABLE comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    position INTEGER,
    thread_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_comments_document ON comments(document_id, created_at);
```

---

## API Documentation

### Authentication Endpoints

Base URL: `http://localhost:3001/api/auth`

#### POST /register
Register a new user account.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe"
}
```

**Response (201 Created):**
```json
{
  "user": {
    "id": "uuid-here",
    "email": "user@example.com",
    "name": "John Doe",
    "created_at": "2025-01-15T10:30:00Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400` - Validation error (invalid email, weak password)
- `409` - Email already exists
- `500` - Server error

#### POST /login
Authenticate user and receive JWT token.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response (200 OK):**
```json
{
  "user": {
    "id": "uuid-here",
    "email": "user@example.com",
    "name": "John Doe"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400` - Missing email or password
- `401` - Invalid credentials
- `500` - Server error

#### GET /me
Get current user information.

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200 OK):**
```json
{
  "user": {
    "id": "uuid-here",
    "email": "user@example.com",
    "name": "John Doe",
    "created_at": "2025-01-15T10:30:00Z"
  }
}
```

### Document Endpoints

Base URL: `http://localhost:3002/api/documents`

All endpoints require authentication header: `Authorization: Bearer <token>`

#### GET /documents
List all documents accessible to the current user.

**Query Parameters:**
- `page` (optional) - Page number (default: 1)
- `limit` (optional) - Items per page (default: 20)

**Response (200 OK):**
```json
{
  "documents": [
    {
      "id": "uuid-here",
      "title": "My Document",
      "content": "<p>Document content...</p>",
      "owner_id": "uuid-here",
      "version": 5,
      "created_at": "2025-01-15T10:30:00Z",
      "updated_at": "2025-01-15T14:20:00Z",
      "access_level": "owner"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 45
  }
}
```

#### POST /documents
Create a new document.

**Request:**
```json
{
  "title": "New Document",
  "content": "<p>Initial content</p>"
}
```

**Response (201 Created):**
```json
{
  "document": {
    "id": "uuid-here",
    "title": "New Document",
    "content": "<p>Initial content</p>",
    "owner_id": "uuid-here",
    "version": 0,
    "created_at": "2025-01-15T10:30:00Z",
    "updated_at": "2025-01-15T10:30:00Z"
  }
}
```

#### GET /documents/:id
Get a specific document.

**Response (200 OK):**
```json
{
  "document": {
    "id": "uuid-here",
    "title": "My Document",
    "content": "<p>Content...</p>",
    "owner_id": "uuid-here",
    "version": 5,
    "created_at": "2025-01-15T10:30:00Z",
    "updated_at": "2025-01-15T14:20:00Z"
  },
  "permission": {
    "access_level": "editor",
    "granted_at": "2025-01-15T11:00:00Z"
  }
}
```

**Error Responses:**
- `404` - Document not found or no access
- `403` - Insufficient permissions

#### PUT /documents/:id
Update document content.

**Request:**
```json
{
  "title": "Updated Title",
  "content": "<p>Updated content...</p>"
}
```

**Response (200 OK):**
```json
{
  "document": {
    "id": "uuid-here",
    "title": "Updated Title",
    "content": "<p>Updated content...</p>",
    "version": 6,
    "updated_at": "2025-01-15T15:00:00Z"
  }
}
```

#### DELETE /documents/:id
Delete a document (owner only).

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Document deleted"
}
```

#### POST /documents/:id/share
Share document with another user.

**Request:**
```json
{
  "user_email": "colleague@example.com",
  "access_level": "editor"
}
```

**Response (200 OK):**
```json
{
  "permission": {
    "id": "uuid-here",
    "document_id": "uuid-here",
    "user_id": "uuid-here",
    "user_name": "Colleague Name",
    "user_email": "colleague@example.com",
    "access_level": "editor",
    "granted_at": "2025-01-15T16:00:00Z"
  }
}
```

#### GET /documents/:id/permissions
List all permissions for a document (owner only).

**Response (200 OK):**
```json
{
  "permissions": [
    {
      "user_id": "uuid-here",
      "user_name": "John Doe",
      "user_email": "john@example.com",
      "access_level": "owner"
    },
    {
      "user_id": "uuid-here",
      "user_name": "Jane Smith",
      "user_email": "jane@example.com",
      "access_level": "editor"
    }
  ]
}
```

### Comment Endpoints

Base URL: `http://localhost:3002/api/documents/:documentId/comments`

#### GET /documents/:documentId/comments
Get all comments for a document.

**Response (200 OK):**
```json
{
  "comments": [
    {
      "id": "uuid-here",
      "content": "Great work!",
      "user_id": "uuid-here",
      "user_name": "John Doe",
      "user_email": "john@example.com",
      "created_at": "2025-01-15T10:30:00Z",
      "updated_at": "2025-01-15T10:30:00Z"
    }
  ]
}
```

#### POST /documents/:documentId/comments
Create a new comment.

**Request:**
```json
{
  "content": "This is a comment"
}
```

**Response (201 Created):**
```json
{
  "comment": {
    "id": "uuid-here",
    "content": "This is a comment",
    "user_id": "uuid-here",
    "user_name": "John Doe",
    "user_email": "john@example.com",
    "created_at": "2025-01-15T10:30:00Z"
  }
}
```

#### PUT /documents/:documentId/comments/:commentId
Update a comment (author only).

**Request:**
```json
{
  "content": "Updated comment text"
}
```

#### DELETE /documents/:documentId/comments/:commentId
Delete a comment (author or document owner).

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Comment deleted"
}
```

### Export Endpoints

Base URL: `http://localhost:3002/api/export`

#### GET /export/:documentId/docx
Export document as Microsoft Word (.docx) file.

**Response:** Binary file download

#### GET /export/:documentId/html
Export document as HTML file.

**Response:** Binary file download

#### GET /export/:documentId/md
Export document as Markdown file.

**Response:** Binary file download

#### GET /export/:documentId/txt
Export document as plain text file.

**Response:** Binary file download

### Version Endpoints

Base URL: `http://localhost:3004/api/versions`

#### GET /versions/:documentId
Get all versions of a document.

**Response (200 OK):**
```json
{
  "versions": [
    {
      "id": "uuid-here",
      "version_number": 5,
      "content": "<p>Content snapshot...</p>",
      "author_id": "uuid-here",
      "author_name": "John Doe",
      "description": "Auto-saved version",
      "created_at": "2025-01-15T10:30:00Z"
    }
  ]
}
```

#### POST /versions/:documentId
Create a new version snapshot.

**Request:**
```json
{
  "description": "Before major changes"
}
```

#### POST /versions/:documentId/:versionId/restore
Restore document to a previous version.

**Response (200 OK):**
```json
{
  "success": true,
  "document": {
    "id": "uuid-here",
    "content": "<p>Restored content...</p>",
    "version": 6
  }
}
```

---

## Operational Transformation

### Overview

Operational Transformation (OT) is the algorithm used to maintain document consistency when multiple users edit simultaneously.

### OT Algorithm

#### Operation Types

**INSERT Operation:**
```javascript
{
  type: 'insert',
  position: 5,
  content: 'hello',
  userId: 'user-uuid',
  version: 3
}
```

**DELETE Operation:**
```javascript
{
  type: 'delete',
  position: 10,
  length: 5,
  userId: 'user-uuid',
  version: 3
}
```

#### Transformation Rules

**INSERT vs INSERT:**
```javascript
if (op1.position < op2.position) {
  op2.position += op1.content.length;
} else if (op1.position > op2.position) {
  op1.position += op2.content.length;
} else {
  // Same position - use userId as tiebreaker
  if (op1.userId < op2.userId) {
    op2.position += op1.content.length;
  }
}
```

**INSERT vs DELETE:**
```javascript
if (op1.type === 'insert' && op2.type === 'delete') {
  if (op1.position <= op2.position) {
    op2.position += op1.content.length;
  } else if (op1.position > op2.position + op2.length) {
    op1.position -= op2.length;
  }
}
```

**DELETE vs DELETE:**
```javascript
if (op1.type === 'delete' && op2.type === 'delete') {
  if (op1.position < op2.position) {
    op2.position -= Math.min(op1.length, op2.position - op1.position);
  } else if (op1.position > op2.position) {
    op1.position -= Math.min(op2.length, op1.position - op2.position);
  }
}
```

### WebSocket Events

**Client � Server:**

```javascript
// Join document editing session
socket.emit('join-document', {
  documentId: 'uuid-here',
  token: 'jwt-token'
});

// Send operation
socket.emit('operation', {
  documentId: 'uuid-here',
  operation: {
    type: 'insert',
    position: 10,
    content: 'text'
  }
});

// Update cursor position
socket.emit('cursor', {
  documentId: 'uuid-here',
  position: 10,
  selection: { start: 10, end: 15 }
});

// Leave document
socket.emit('leave-document', {
  documentId: 'uuid-here'
});
```

**Server � Client:**

```javascript
// Session joined confirmation
socket.on('joined', (data) => {
  // data: { documentId, content, version, activeUsers }
});

// Operation from another user
socket.on('operation', (data) => {
  // data: { documentId, operation, userId, version }
});

// Cursor update
socket.on('cursor', (data) => {
  // data: { documentId, userId, userName, position, color }
});

// User presence
socket.on('presence', (data) => {
  // data: { documentId, userId, userName, action: 'joined'|'left' }
});

// Operation acknowledgment
socket.on('ack', (data) => {
  // data: { operationId, version }
});
```

---

## Authentication & Authorization

### JWT Token Structure

**Payload:**
```json
{
  "userId": "uuid-here",
  "email": "user@example.com",
  "iat": 1642253400,
  "exp": 1642339800
}
```

**Token Expiry:** 24 hours

### Password Security

- **Algorithm:** Bcrypt
- **Salt Rounds:** 10
- **Minimum Length:** 6 characters

### Authorization Middleware

All protected endpoints use the `authenticate` middleware:

```javascript
const authenticate = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};
```

---

## Frontend Architecture

### State Management (Redux)

**Auth Slice:**
```javascript
{
  auth: {
    user: { id, email, name },
    token: 'jwt-token',
    isAuthenticated: true
  }
}
```

### Component Hierarchy

```
App
   Login
   Register
   DocumentList
      Document Cards
   CollaborativeEditor
       Quill Editor
       Toolbar
       VersionHistory
       ShareDocument
       Comments
       FindReplace
```

### WebSocket Connection Management

```javascript
const socket = io('http://localhost:3003', {
  auth: { token: localStorage.getItem('token') }
});

socket.on('connect', () => {
  socket.emit('join-document', { documentId, token });
});

socket.on('operation', (data) => {
  // Apply operation to Quill editor
});
```

---


---

**Documentation Version:** 1.0.0
**Last Updated:** December 2025
**Team:** MR Stallions

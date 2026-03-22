[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/Ec25vTis)

# Collaborative Text Editor (CTE)

**Live Website:** [stallionscte.eastasia.cloudapp.azure.com](http://stallionscte.eastasia.cloudapp.azure.com)

A real-time collaborative text editor built with microservices architecture, featuring operational transformation for conflict resolution, version control, and document sharing capabilities.

**Team:** MR Stallions
**Course:** CS-3810: Design Practices in Computer Science
**Institution:** Ashoka University

![Horse Logo](frontend/public/horse-logo.png)

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)

## Overview

The Collaborative Text Editor is a web-based application that allows multiple users to edit documents simultaneously in real-time. It implements Operational Transformation (OT) algorithms to handle concurrent edits, ensuring consistency across all clients. The application is built using a microservices architecture and is deployed on Microsoft Azure.

### Key Capabilities

- **Real-time Collaboration**: See other users' changes instantly as they type
- **Smart Conflict Resolution**: Operational Transformation ensures document consistency
- **Rich Text Editing**: Format text with bold, italic, underline, lists, and more
- **Secure Authentication**: JWT-based user authentication and authorization
- **Permission Management**: Control who can view, edit, or own your documents
- **Version Control**: Track changes and restore previous versions
- **Document Export**: Download documents in multiple formats (DOCX, HTML, MD, TXT)
- **Accessibility**: WCAG AA compliant for screen readers and keyboard navigation

## Features

### Core Features

✅ **Real-time Collaboration**
- Multiple users can edit the same document simultaneously
- See other users' cursors with color-coded indicators
- Live user presence tracking

✅ **Operational Transformation**
- Intelligent conflict resolution for concurrent edits
- Ensures document consistency across all clients
- Handles INSERT and DELETE operations

✅ **User Authentication & Authorization**
- Secure JWT-based authentication
- Password hashing with bcrypt
- Protected routes and API endpoints

✅ **Document Management**
- Create, read, update, and delete documents
- Rich text editing with Quill.js
- Document title and content management

✅ **Permission System**
- Three access levels: Owner, Editor, Viewer
- Document sharing with configurable permissions
- Permission-based feature access

✅ **Version Control**
- Automatic version snapshots
- View document history
- Restore to previous versions
- Compare different versions

### Additional Features

📄 **Document Export**
- Export to DOCX (Microsoft Word)
- Export to HTML
- Export to Markdown
- Export to TXT (plain text)

💬 **Document Comments**
- Add comments to documents
- Edit and delete your own comments
- Document owners can delete any comment
- Timestamped comment history

🔍 **Find and Replace**
- Search text within documents
- Replace single or all occurrences
- Case-sensitive search option

♿ **Accessibility**
- WCAG AA compliant
- Screen reader support with ARIA labels
- Keyboard navigation
- High contrast colors (4.5:1 ratio)
- Focus indicators
- Reduced motion support

📱 **Responsive Design**
- Works on desktop, tablet, and mobile
- Adaptive layouts
- Touch-friendly interfaces

## Technology Stack

### Frontend
- **React 18.3** - Modern UI library
- **Vite 7.2** - Fast build tool and dev server
- **Redux Toolkit 2.5** - State management
- **Quill.js 2.0** - Rich text editor
- **Socket.IO Client 4.8** - WebSocket communication
- **Axios 1.7** - HTTP client
- **React Router 7.1** - Navigation

### Backend Services
- **Node.js 18+** - JavaScript runtime
- **Express.js 4.18** - Web framework
- **Socket.IO 4.6** - Real-time bidirectional communication
- **PostgreSQL 15** - Primary database
- **Redis 7** - Caching and session storage
- **JWT** - Authentication tokens
- **Bcrypt** - Password hashing

### DevOps & Infrastructure
- **Docker 20.10+** - Containerization
- **Docker Compose 2.0+** - Multi-container orchestration
- **Azure VM** - Cloud hosting platform
- **GitHub** - Version control and collaboration

### Development Tools
- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Nodemon** - Development auto-restart

## Architecture

The application follows a **microservices architecture** with four main backend services, a frontend application, and supporting infrastructure services.

```
┌─────────────────┐
│   Frontend      │ (React + Vite)
│   Port 5173     │
└────────┬────────┘
         │
    ┌────┴────┬────────┬─────────┬──────────┐
    │         │        │         │          │
┌───▼───┐ ┌──▼──┐ ┌───▼───┐ ┌───▼───┐ ┌───▼────┐
│ Auth  │ │ Doc │ │ Sync  │ │Version│ │Database│
│ :3001 │ │:3002│ │ :3003 │ │ :3004 │ │ :5432  │
└───┬───┘ └──┬──┘ └───┬───┘ └───┬───┘ └───┬────┘
    │        │        │         │         │
    └────────┴────────┴─────────┴─────────┤
                                           │
                                      ┌────▼────┐
                                      │  Redis  │
                                      │  :6379  │
                                      └─────────┘
```

### Service Responsibilities

**1. Auth Service (Port 3001)**
- User registration and login
- JWT token generation
- Token validation
- Password hashing and verification
- User session management

**2. Document Service (Port 3002)**
- Document CRUD operations
- Permission management
- Document sharing
- Export functionality (DOCX, HTML, MD, TXT)
- Comment management

**3. Sync Service (Port 3003)**
- Real-time WebSocket connections
- Operational Transformation engine
- Cursor position synchronization
- User presence tracking
- Operation broadcasting

**4. Version Service (Port 3004)**
- Version history management
- Version snapshots
- Version comparison
- Document restoration

**5. PostgreSQL (Port 5432)**
- Primary data storage
- User accounts
- Documents and content
- Permissions
- Comments
- Versions

**6. Redis (Port 6379)**
- Session caching
- Real-time data
- Operation queues

## API Documentation

For detailed API documentation, see [DOCUMENTATION.md](./DOCUMENTATION.md).

### Quick API Reference

#### Authentication Endpoints
```
POST /api/auth/register   - Register new user
POST /api/auth/login      - Login user
GET  /api/auth/me         - Get current user info (requires auth)
```

#### Document Endpoints
```
GET    /api/documents              - List user's documents (requires auth)
POST   /api/documents              - Create new document (requires auth)
GET    /api/documents/:id          - Get specific document (requires auth)
PUT    /api/documents/:id          - Update document (requires auth)
DELETE /api/documents/:id          - Delete document (requires auth)
POST   /api/documents/:id/share    - Share document (requires auth)
GET    /api/documents/:id/permissions - List permissions (requires auth)
```

#### Comment Endpoints
```
GET    /api/documents/:id/comments              - Get all comments (requires auth)
POST   /api/documents/:id/comments              - Create comment (requires auth)
PUT    /api/documents/:id/comments/:commentId   - Update comment (requires auth)
DELETE /api/documents/:id/comments/:commentId   - Delete comment (requires auth)
```

#### Export Endpoints
```
GET /api/export/:documentId/docx  - Export as DOCX (requires auth)
GET /api/export/:documentId/html  - Export as HTML (requires auth)
GET /api/export/:documentId/md    - Export as Markdown (requires auth)
GET /api/export/:documentId/txt   - Export as plain text (requires auth)
```

#### Version Endpoints
```
GET  /api/versions/:documentId                        - List all versions (requires auth)
POST /api/versions/:documentId                        - Create version snapshot (requires auth)
GET  /api/versions/:documentId/:versionId             - Get specific version (requires auth)
POST /api/versions/:documentId/:versionId/restore     - Restore version (requires auth)
GET  /api/versions/:documentId/compare                - Compare versions (requires auth)
```

## Project Structure

```
project-2-mr-stallions-1/
├── frontend/                    # React frontend application
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── CollaborativeEditor.jsx
│   │   │   ├── Comments.jsx
│   │   │   ├── ShareDocument.jsx
│   │   │   ├── VersionHistory.jsx
│   │   │   └── FindReplace.jsx
│   │   ├── pages/              # Page components
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   └── DocumentList.jsx
│   │   ├── store/              # Redux store
│   │   │   ├── authSlice.js
│   │   │   └── store.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── public/
│   │   └── horse-logo.svg      # MR Stallions logo
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
│
├── services/
│   ├── auth/                   # Authentication service
│   │   ├── src/
│   │   │   ├── controllers/
│   │   │   │   └── authController.js
│   │   │   ├── models/
│   │   │   │   └── user.js
│   │   │   ├── routes/
│   │   │   │   └── auth.js
│   │   │   ├── middleware/
│   │   │   │   └── authenticate.js
│   │   │   ├── config/
│   │   │   │   └── database.js
│   │   │   └── index.js
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   ├── document/               # Document management service
│   │   ├── src/
│   │   │   ├── controllers/
│   │   │   │   ├── documentController.js
│   │   │   │   ├── exportController.js
│   │   │   │   └── commentController.js
│   │   │   ├── models/
│   │   │   │   ├── document.js
│   │   │   │   └── permission.js
│   │   │   ├── routes/
│   │   │   │   ├── documents.js
│   │   │   │   ├── export.js
│   │   │   │   └── comments.js
│   │   │   └── index.js
│   │   └── Dockerfile
│   │
│   ├── sync/                   # Real-time synchronization service
│   │   ├── src/
│   │   │   ├── websocket/
│   │   │   │   ├── server.js
│   │   │   │   └── handlers.js
│   │   │   ├── ot/            # Operational Transformation
│   │   │   │   ├── transformer.js
│   │   │   │   └── engine.js
│   │   │   ├── models/
│   │   │   │   └── operation.js
│   │   │   └── index.js
│   │   └── Dockerfile
│   │
│   └── version/                # Version control service
│       ├── src/
│       │   ├── controllers/
│       │   │   └── versionController.js
│       │   ├── models/
│       │   │   └── version.js
│       │   ├── routes/
│       │   │   └── versions.js
│       │   └── index.js
│       └── Dockerfile
│
├── database/
│   └── init.sql                # PostgreSQL schema
│
├── docker-compose.yml          # Docker orchestration
├── .env.example               # Environment template
├── .gitignore
├── README.md                  # This file
└── DOCUMENTATION.md           # Detailed technical documentation
```

## Troubleshooting

### Common Issues and Solutions

**Issue: Port already in use**
```bash
# Find process using port
lsof -ti:5173 | xargs kill -9

# Or change port in docker-compose.yml
```

**Issue: Database connection failed**
```bash
# Restart database
docker compose restart postgres

# Check database logs
docker compose logs postgres

# Verify database is running
docker compose ps postgres
```

**Issue: Services not starting**
```bash
# View service logs
docker compose logs <service-name>

# Rebuild containers
docker compose up -d --build

# Remove all containers and start fresh
docker compose down -v
docker compose up -d
```

**Issue: Cannot access frontend**
```bash
# Check frontend is running
docker compose ps frontend

# Check frontend logs
docker compose logs frontend

# Restart frontend
docker compose restart frontend
```

**Issue: Authentication not working**
```bash
# Verify auth service is running
curl http://localhost:3001/health

# Check auth service logs
docker compose logs auth-service

# Verify JWT_SECRET is set in .env
```

## License

This project is created for educational purposes as part of a college assignment at Ashoka University.
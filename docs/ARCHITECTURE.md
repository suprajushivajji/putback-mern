# PutBack Architecture Documentation

## Overview

PutBack is an Evidence-Based Infrastructure Change Management system that tracks temporary infrastructure changes (debug logging, maintenance mode, feature flags, server replicas) with owners, expiry deadlines, rollback instructions, and HTTP-based verification.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         PutBack MERN Application                    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────┐         ┌─────────────────┐                  │
│  │   Frontend      │         │   Backend       │                  │
│  │   (React +      │         │   (Node/        │                  │
│  │    Vite +       │◄───────►│    Express)     │                  │
│  │    Tailwind)    │  REST   │                 │                  │
│  └─────────────────┘   API    └────────┬────────┘                  │
│                                        │                            │
│                                        ▼                            │
│                              ┌─────────────────┐                   │
│                              │   MongoDB       │                   │
│                              │   Atlas +       │                   │
│                              │   Mongoose      │                   │
│                              └─────────────────┘                   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Folder Structure

```
putback-mern/
├── client/                    # React + Vite Frontend
│   ├── src/
│   │   ├── api/              # Axios instances & API calls
│   │   ├── auth/             # Auth context & protected routes
│   │   ├── components/       # UI components (shadcn/ui)
│   │   ├── hooks/            # Custom hooks
│   │   ├── lib/              # Utilities, constants, helpers
│   │   ├── pages/            # Page components
│   │   ├── stores/           # Zustand or similar state
│   │   └── main.jsx          # Entry point
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.css
│   └── vite.config.jsx
├── server/                    # Node/Express Backend
│   ├── auth/                 # JWT middleware, bcrypt utils
│   ├── models/               # Mongoose schemas
│   ├── routes/               # Express routes
│   ├── verification/         # HTTP verification engine
│   ├── lib/                  # Middleware, error handlers
│   ├── utils/                # Helper functions
│   ├── index.js              # Entry point (app.listen)
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── ARCHITECTURE.md       # This file
│   ├── API.md
│   ├── SECURITY.md
│   ├── CODE0_USAGE.md
│   └── PROJECT_CHECKLIST.md
├── .gitignore
├── README.md
├── package.json              # Root scripts
└── vercel.json               # Vercel deployment config
```

## Data Models

### User Schema
```javascript
{
  fullName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // bcrypt hashed
  role: { type: String, enum: ['engineer', 'team_lead'], default: 'engineer' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}
```

### Change Schema
```javascript
{
  title: { type: String, required: true },
  description: { type: String },
  changeType: { 
    type: String, 
    enum: ['debug_logging', 'maintenance_mode', 'feature_flag', 'server_replicas', 'other'],
    required: true 
  },
  target: { type: String, required: true },
  currentValue: { type: String, required: true },
  previousValue: { type: String, required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  requestedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'verified', 'overdue', 'rolled_back', 'closed'],
    default: 'pending' 
  },
  rollbackInstructions: { type: String },
  verification: {
    attemptedAt: Date,
    verifiedAt: Date,
    verificationMethod: { type: String, enum: ['http_check', 'manual'], default: 'http_check' },
    status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    responseCode: Number,
    responseBody: String
  },
  extensionRequests: [{
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    requestedAt: { type: Date, default: Date.now },
    newExpiresAt: { type: Date, required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    reason: { type: String, required: true }
  }],
  auditLog: [{
    action: { 
      type: String, 
      enum: ['created', 'status_changed', 'verified', 'rolled_back', 'closed', 'extension_requested', 'extension_approved'] 
    },
    actor: { type: Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
    details: String
  }]
}
```

### Indexes
- User: `{ email: 1 }` (unique)
- Change: `{ owner: 1, status: 1 }`, `{ expiresAt: 1 }`, `{ status: 1, expiresAt: 1 }`

## Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | React 18 + Vite | SPA framework |
| Styling | Tailwind CSS + shadcn/ui | UI components & styling |
| State | Zustand / React Context | Client state management |
| HTTP | Axios | API client |
| Backend | Node.js + Express | REST API server |
| Database | MongoDB Atlas + Mongoose | Data persistence |
| Auth | JWT + bcrypt | Authentication & authorization |
| Validation | Zod | Schema validation |
| Charts | Recharts | Analytics dashboard |
| Testing | Jest + Supertest + Playwright | Unit, integration, E2E |
| AI | OpenRouter (free models) | Optional risk analysis |

## Core Components

### 1. Authentication Module (`server/auth/`)
- JWT token generation and validation
- Password hashing with bcrypt (12+ rounds)
- Role-based access middleware

### 2. Change Management Module (`server/routes/changes/`)
- CRUD operations for infrastructure changes
- Role-based permissions (engineer owns changes, team lead manages all)
- Status lifecycle management

### 3. Verification Engine (`server/verification/`)
- Server-controlled target allowlist (SSRF prevention)
- HTTP GET with 5-second timeout
- Redirect rejection (max 3 same-origin hops)
- Response validation against expected state
- Atomic status transitions

### 4. Demo Infrastructure Lab (`server/verification/lab/`)
- In-memory/JSON persisted infrastructure states
- Simulated targets: production-web-01, staging-db, etc.
- State mutations for testing verification flow

### 4. Extension & Audit Module (`server/routes/extensions/`, `server/routes/audit/`)
- Extension request/approval workflow
- Comprehensive audit logging for all state changes

## Change Lifecycle State Machine

```
                    ┌─────────────┐
                    │   CREATED   │
                    │  (pending)  │
                    └──────┬──────┘
                           │
           ┌───────────────┼───────────────┐
           ▼               ▼               ▼
    ┌────────────┐ ┌────────────┐ ┌────────────┐
    │  VERIFY    │ │  EXTEND    │ │  CLOSE     │
    │  (http)    │ │  (request) │ │  (manual)  │
    └─────┬──────┘ └─────┬──────┘ └─────┬──────┘
          │              │              │
          ▼              ▼              ▼
    ┌────────────┐ ┌────────────┐ ┌────────────┐
    │  SUCCESS   │ │  APPROVED  │ │   CLOSED   │
    │  (verified)│ │ (new expiry)│ │  (unverified)│
    └────────────┘ └────────────┘ └────────────┘
          │              │
          ▼              ▼
    ┌─────────────────────────────┐
    │      OVERDUE (expired)      │
    │  expiresAt < now & !verified│
    └─────────────────────────────┘
```

## Verification Flow

1. User triggers verification on a change
2. Backend looks up `target` in server allowlist
3. HTTP GET to `{target}/health` or `{target}/config`
4. Apply timeout (5s) and redirect limits
5. Validate response matches expected `currentValue`
6. On success: `status = 'verified'`, `verification.status = 'success'`
7. On failure: `verification.status = 'failed'`, status remains pending/overdue
8. Audit log entry created

## Deployment Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│    Vercel       │     │     Render      │     │  MongoDB Atlas  │
│   (Frontend)    │────►│   (Backend)     │────►│   (Database)    │
│                 │     │                 │     │                 │
│  Static files   │     │  Node/Express   │     │  Cluster (free) │
│  SPA hosting    │     │  Web Service    │     │  Mongoose ODM   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## Environment Variables

### Server (.env)
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your-secret-key
JWT_EXPIRY=15m
CLIENT_URL=http://localhost:5173
VERIFICATION_ALLOWLIST=production-web-01,staging-db,feature-flag-service
VERIFICATION_TIMEOUT_MS=5000
```

### Client (.env)
```env
VITE_API_URL=http://localhost:5000/api
VITE_OPENROUTER_API_KEY=optional-for-ai
```

## Scalability Considerations

- Stateless JWT auth enables horizontal scaling
- MongoDB indexes optimize common query patterns
- Verification engine is idempotent and can run as background job
- Demo lab is in-memory; replace with real infrastructure adapters in production
- Rate limiting protects verification endpoints from abuse

## Future Extensibility

- **AI Risk Analysis**: OpenRouter integration for rollback recommendations (optional)
- **Webhooks**: Notify external systems on change events
- **Scheduled Verification**: Cron-based automatic verification runs
- **Multi-tenancy**: Team/organization isolation
- **Real Infrastructure Adapters**: Replace demo lab with AWS/GCP/Azure APIs
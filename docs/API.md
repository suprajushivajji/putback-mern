# PutBack REST API Documentation

## Base URL

```
Development:  http://localhost:5000/api
Embarko:      https://<app-name>.embarko.app/api
Render:       https://<your-render-service>.onrender.com/api
```

When Express serves the React client on Embarko, the browser uses the relative
`/api` path, so the API and frontend share the same origin.

## Authentication

All protected routes require a Bearer token in the Authorization header:

```
Authorization: Bearer <jwt-token>
```

Tokens are obtained via `POST /auth/login` and expire in 15 minutes.

## Response Format

### Success
```json
{
  "success": true,
  "data": { ... },
  "meta": { ... }  // pagination, etc.
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [...]
  }
}
```

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Zod validation failed |
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Duplicate resource |
| `INTERNAL_ERROR` | 500 | Server error |

---

## Authentication Routes

### Register User
```
POST /api/auth/register
```

**Request Body:**
```json
{
  "fullName": "John Engineer",
  "email": "john@example.com",
  "password": "SecurePass123!"
}
```

Public registration always creates an `engineer` account. Any supplied `role`
field is ignored; team-lead access must be provisioned outside this endpoint.

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "fullName": "John Engineer",
      "email": "john@example.com",
      "role": "engineer"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Login
```
POST /api/auth/login
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "securePass123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "fullName": "John Engineer",
      "email": "john@example.com",
      "role": "engineer"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Refresh Token (Optional)
```
POST /api/auth/refresh
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Logout
```
POST /api/auth/logout
```

**Response (200):**
```json
{
  "success": true,
  "data": { "message": "Logged out successfully" }
}
```

---

## Change Routes

All routes require authentication. Engineers can only access their own changes; Team Leads can access all.

### List Changes
```
GET /api/changes
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |
| `status` | string | Filter: `pending`, `active`, `overdue`, `closed`, `closed_verified`, `closed_unverified` |
| `changeType` | string | Filter: `debug_logging`, `maintenance_mode`, `feature_flag`, `server_replicas`, `other` |
| `owner` | string | User ID (Team Lead only) |
| `target` | string | Filter by registered infrastructure service key |
| `environment` | string | Filter by service environment |
| `riskLevel` | string | Filter: `low`, `medium`, `high`, `critical` |
| `search` | string | Search in title, description, target, reason and rollback instructions |
| `sortBy` | string | Sort by `requestedAt`, `expiresAt`, `title`, `status`, `createdAt` or `riskLevel` |
| `sortOrder` | string | `asc` or `desc` (default: `desc`) |

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "507f1f77bcf86cd799439012",
      "title": "Enable debug logging",
      "description": "Temporary debug logging for incident #1234",
      "reason": "Collect diagnostic information during an approved incident response.",
      "riskLevel": "medium",
      "changeType": "debug_logging",
      "target": "api-gateway",
      "currentValue": "debug",
      "previousValue": "info",
      "owner": {
        "id": "507f1f77bcf86cd799439011",
        "fullName": "John Engineer",
        "email": "john@example.com"
      },
      "requestedAt": "2024-01-15T10:30:00.000Z",
      "expiresAt": "2024-01-16T10:30:00.000Z",
      "status": "pending",
      "rollbackInstructions": "Set log level back to info",
      "verification": {
        "attemptedAt": null,
        "verifiedAt": null,
        "verificationMethod": "http_check",
        "status": "pending",
        "responseCode": null,
        "responseBody": null
      },
      "extensionRequests": [],
      "auditLog": [
        {
          "action": "created",
          "actor": "507f1f77bcf86cd799439011",
          "timestamp": "2024-01-15T10:30:00.000Z",
          "details": "Change created by John Engineer"
        }
      ],
      "expired": false
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

### Get Single Change
```
GET /api/changes/:id
```

**Response (200):**
```json
{
  "success": true,
  "data": { ... }  // full change object
}
```

### Create Change
```
POST /api/changes
```

**Request Body:**
```json
{
  "title": "Enable debug logging",
  "description": "Temporary debug logging for incident #1234",
  "changeType": "debug_logging",
  "target": "api-gateway",
  "currentValue": "debug",
  "previousValue": "info",
  "expiresAt": "2024-01-16T10:30:00.000Z",
  "rollbackInstructions": "Set log level back to info via config map",
  "reason": "Collect diagnostic information during an approved incident response.",
  "revertCondition": {
    "field": "debugEnabled",
    "expectedValue": false,
    "baselineValue": false
  }
}
```

**Response (201):**
```json
{
  "success": true,
  "data": { ... }  // created change object
}
```

### Update Change
```
PATCH /api/changes/:id
```

**Request Body (all fields optional):**
```json
{
  "title": "Updated title",
  "description": "Updated description",
  "reason": "Updated operational justification.",
  "riskLevel": "high",
  "rollbackInstructions": "Updated rollback steps"
}
```

Owners and team leads may update permitted descriptive fields. The API rejects
status, ownership, expiry, and verification-condition changes; state
transitions use their dedicated endpoints.

**Response (200):**
```json
{
  "success": true,
  "data": { ... }  // updated change object
}
```

### Trigger Verification
```
POST /api/changes/:id/verify
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "change": { ... },
    "verification": {
      "attemptedAt": "2024-01-15T11:00:00.000Z",
      "verifiedAt": "2024-01-15T11:00:05.000Z",
      "verificationMethod": "http_check",
      "status": "success",
      "responseCode": 200,
      "responseBody": "{\"logLevel\":\"debug\"}"
    }
  }
}
```

### Request Extension
```
POST /api/changes/:id/extensions
```

`POST /api/changes/:id/extend` remains a compatibility alias.

**Request Body:**
```json
{
  "newExpiresAt": "2024-01-17T10:30:00.000Z",
  "reason": "Need more time to complete debugging"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "extensionRequest": {
      "id": "ext_507f1f77bcf86cd799439013",
      "requestedBy": "507f1f77bcf86cd799439011",
      "requestedAt": "2024-01-15T11:30:00.000Z",
      "newExpiresAt": "2024-01-17T10:30:00.000Z",
      "approvedBy": null,
      "approvedAt": null,
      "reason": "Need more time to complete debugging",
      "status": "pending"
    }
  }
}
```

### Close Change (Manual, Unverified)
```
POST /api/changes/:id/force-close
```

Only team leads may manually close a change. `POST /api/changes/:id/close`
is a compatibility alias.

**Request Body:**
```json
{
  "reason": "Issue resolved, change no longer needed"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "change": { ... }  // status: "closed"
  }
}
```

---

## Extension Routes (Team Lead Only)

### List Pending Extensions
```
GET /api/extensions
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | number | Page number |
| `limit` | number | Items per page |
| `status` | string | `pending`, `approved`, `rejected` |

### Approve/Reject Extension
```
PATCH /api/extensions/:id/review
```

**Request Body:**
```json
{
  "action": "approve",  // or "reject"
  "notes": "Approved - critical debugging needed"  // optional
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "extensionRequest": {
      "id": "ext_507f1f77bcf86cd799439013",
      "approvedBy": "507f1f77bcf86cd799439014",
      "approvedAt": "2024-01-15T12:00:00.000Z",
      "status": "approved"
    },
    "change": { ... }  // updated change with new expiresAt
  }
}
```

---

## Audit Routes

### Get Audit Log
```
GET /api/audit
```

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | number | Page number |
| `limit` | number | Items per page |
| `changeId` | string | Filter by change |
| `action` | string | Filter by action type |

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "audit_507f1f77bcf86cd799439015",
      "changeId": "507f1f77bcf86cd799439012",
      "action": "verified",
      "actor": {
        "id": "507f1f77bcf86cd799439011",
        "fullName": "John Engineer"
      },
      "timestamp": "2024-01-15T11:00:05.000Z",
      "details": "HTTP verification succeeded"
    }
  ],
  "meta": { ... }
}
```

---

## Health Check

### Health
```
GET /api/health
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-15T12:00:00.000Z",
    "version": "1.0.0",
    "database": "connected"
  }
}
```

---

## Data Models (API Representation)

### User
```typescript
interface User {
  id: string;
  fullName: string;
  email: string;
  role: 'engineer' | 'team_lead';
  createdAt: string;
  updatedAt: string;
}
```

### Change
```typescript
interface Change {
  id: string;
  title: string;
  description?: string;
  changeType: 'debug_logging' | 'maintenance_mode' | 'feature_flag' | 'server_replicas' | 'other';
  target: string;
  currentValue: string;
  previousValue: string;
  owner: User;
  requestedAt: string;
  expiresAt: string;
  environment: 'production' | 'staging' | 'development';
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'active' | 'verified' | 'overdue' | 'rolled_back' | 'closed' | 'closed_verified' | 'closed_unverified';
  closedAt?: string | null;
  synthetic: boolean;
  rollbackInstructions?: string;
  verification: {
    attemptedAt?: string;
    verifiedAt?: string;
    verificationMethod: 'http_check' | 'manual';
    status: 'pending' | 'success' | 'failed';
    responseCode?: number;
    responseBody?: string;
  };
  extensionRequests: ExtensionRequest[];
  auditLog: AuditEntry[];
  expired: boolean;
}
```

### ExtensionRequest
```typescript
interface ExtensionRequest {
  id: string;
  requestedBy: User;
  requestedAt: string;
  newExpiresAt: string;
  approvedBy?: User;
  approvedAt?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}
```

### AuditEntry
```typescript
interface AuditEntry {
  id: string;
  changeId: string;
  action: 'created' | 'status_changed' | 'change_updated' | 'verified' | 'rolled_back' | 'closed' | 'closed_verified' | 'closed_unverified' | 'verification_failed' | 'verification_succeeded' | 'extension_requested' | 'extension_approved' | 'extension_rejected';
  actor: User;
  timestamp: string;
  details?: string;
}
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| All API routes | 100 requests per minute per IP by default; configurable with `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX` |
| `/api/ai/*` | Additional 30 requests per minute; provider calls also capped at 5/user/day and 10/application/day by default |

---

## Phase 5: Demo Lab and Revert Verification

### Demo Infrastructure Lab

`GET /api/demo/services`

Returns the authenticated user's isolated demo state. The same service-key state
is never shared with another user.

`PATCH /api/demo/services/:serviceKey`

Allowed fields: `debugEnabled`, `maintenanceEnabled`,
`featureFlagEnabled`, and `replicaCount`.

### Internal Verification Endpoint

`GET /api/demo/internal/services/:serviceKey/snapshot`

This server-only endpoint requires `x-putback-internal-secret` and
`x-putback-owner-id`. It is not a public verification target and never accepts
client-supplied URLs.

### Verification APIs

- `POST /api/changes/:id/verify`
- `GET /api/changes/:id/verifications`
- `GET /api/verifications`

Each attempt persists change ID, actor, timestamp, expected value, observed
value, HTTP status, duration, pass/fail result and failure reason. A failed
attempt leaves the change active. A successful immutable revert closes the
change as `closed_verified`. `GET /api/verifications` accepts `page`, `limit`,
`passed`, `changeId`, and `target`; engineers see only attempts for their own
changes.

### Extension APIs

- `POST /api/changes/:id/extensions`
- `GET /api/extensions`
- `PATCH /api/extensions/:id/review`

Extension requests require a minimum justification, future expiry and prevent
duplicate pending requests. Lead review actions are approved or rejected.

### Manual Closure

- `POST /api/changes/:id/force-close`

Only team leads may force-close. This workflow stores `closed_unverified` and
never represents manual closure as verified.

## Phase 6 Dashboard Analytics

- `GET /api/dashboard/summary`
- `GET /api/dashboard/trends`
- `GET /api/dashboard/risk-distribution`
- `GET /api/dashboard/upcoming-expiries`
- `GET /api/dashboard/recent-activity`
- `GET /api/dashboard/service-breakdown`

All metrics are calculated from MongoDB changes, verifications and audit records.
Engineers receive only their owned change scope; team leads receive all changes.

Metric definitions:

- `activeChanges`: count of changes whose status is pending, active or overdue.
- `dueWithin24Hours`: pending or active changes with expiry from now through the next 24 hours.
- `overdueChanges`: pending, active or overdue changes with expiry before the current time; this is computed dynamically from `expiresAt`.
- `verifiedClosures`: status is `closed_verified`.
- `unverifiedClosures`: status is `closed_unverified`.
- `pendingExtensionRequests`: count of changes with a pending extension request; duplicate pending requests per change are prevented by the extension API.
- `verificationSuccessRate`: passed verification records divided by all scoped verification records, including explicitly marked synthetic seed history.
- `averageClosureDurationHours`: mean of `closedAt - requestedAt` for closed records with both timestamps, divided by 3,600,000.
- `trends`: change creation, verified closure and unverified closure counts over rolling 7-, 14- and 30-day windows.
- `riskDistribution`: change count grouped by `riskLevel`; records without a value are grouped under `medium`.
- `serviceBreakdown`: change totals and closure states grouped by target service key.
- `upcoming-expiries`: active-scope changes with an expiry at or after the request time, ordered by earliest expiry.
- `recent-activity`: most recent persisted audit events and verification attempts, combined and ordered by timestamp.

Synthetic seed records are marked with `synthetic=true` and verification records
also use `executionMode=synthetic`. Seeded evidence is not live HTTP evidence.

## Optional OpenRouter Intelligence

All AI endpoints require a JWT. OpenRouter is an optional server-side provider;
every analysis also has a deterministic rule-based result when the provider is
unconfigured, unavailable, malformed, timed out, or rate-limited. Responses
identify their actual source with `source: "openrouter_ai"` or
`source: "rule_based"`. AI content is advisory only and cannot modify
infrastructure, approve extensions, change permissions, or determine
verification success.

The server uses only the exact configured model `openrouter/free`, and never
switches to a paid model. Provider prompts contain only allowlisted metadata:
change type, registered target, status, risk level, environment, expiry,
supported verification field and audit action/timestamps. User free text
(including titles, descriptions, reasons, rollback instructions, operational
values, expected values and audit comments) is excluded because it can contain
credentials. Structured JSON is validated with Zod, output is capped at 700
tokens, redirects are rejected, and requests use
`OPENROUTER_TIMEOUT_MS` (default 8000, maximum 30000).
The API key is server-only and is never returned by status or analysis APIs.

### Provider status
```
GET /api/ai/status
```

Returns configuration availability, configured model, per-user and global
daily request usage/limits, and whether a rule-based fallback is available.
This endpoint does not call OpenRouter and never returns credentials.

### Analysis requests

| Endpoint | Purpose | Request |
|---|---|---|
| `POST /api/ai/risk-analysis` | Risk level, explanation, precautions, remediation | `{ "changeId": "<id>" }` |
| `POST /api/ai/rollback-plan` | Suggested rollback instructions and precautions | `{ "changeId": "<id>" }` |
| `POST /api/ai/verification-recommendation` | Supported verification field and steps | `{ "changeId": "<id>" }` |
| `POST /api/ai/overdue-analysis` | Impact and remediation for an expired, open change | `{ "changeId": "<id>" }` |
| `POST /api/ai/change-summary` | Change and audit-history summary | `{ "changeId": "<id>" }` |

Risk and rollback analysis also accept an unsaved draft instead of `changeId`:
`{ "draft": { ... } }`. Drafts are strictly validated, limited in field length,
and must use a registered service key and supported revert condition. A request
must provide exactly one of `changeId` or `draft`; draft analysis is not
associated with a persisted change.

Engineers may analyze only changes they own; team leads may analyze any change.
Overdue analysis is limited to expired changes that are not closed.

Successful responses use the standard envelope. `data` contains the validated
analysis fields plus `analysisType`, `source`, `modelUsed` (null for fallback),
`createdAt`, and `cached`. A fallback may also include `fallbackReason` such as
`missing_api_key`, `provider_quota_exceeded`, `timeout`, or
`invalid_response`. Provider failures return the deterministic fallback rather
than a success-shaped AI result. Authentication/authorization and malformed
requests use the standard 401/403/400 errors; short-window AI throttling returns
429 `AI_RATE_LIMITED`.

Provider usage is atomically limited to five attempts per user per UTC day and
to `OPENROUTER_DAILY_GLOBAL_LIMIT` attempts across the application (default
10). Cache hits for identical successful analyses are retained for 24 hours
and do not consume provider quota. Exhausted daily limits do not trigger
provider retries. Configure `OPENROUTER_API_KEY` only in the server
environment; `OPENROUTER_BASE_URL` defaults to
`https://openrouter.ai/api/v1`, and `OPENROUTER_MODEL` defaults to
`openrouter/free`.

The AI router also applies a short-window limit of 30 requests per user per
minute. Rule-based responses remain available when the provider quota is
exhausted and do not initiate an OpenRouter request.

---

## Versioning

The current API prefix is `/api`. The API is not yet versioned.
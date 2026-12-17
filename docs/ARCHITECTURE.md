# PutBack Architecture

PutBack is an evidence-based infrastructure change-management application. It
records temporary changes, owners, rollback instructions and expiry deadlines,
then verifies a revert against a server-controlled, MongoDB-backed simulated
service state.

## Runtime shape

```text
React + Vite browser
        │ JSON REST API, Bearer JWT
        ▼
Express API ─────── MongoDB / Mongoose
    │                   ├─ users and roles
    │                   ├─ changes, verification and audit history
    │                   ├─ registered services and per-user demo state
    │                   └─ optional AI analysis and usage counters
    └─ fixed loopback HTTP verification target
```

The client uses React Router, an Axios API client, React context for
authentication, shared components and CSS. The server registers the API
routers in `server/app.js`; `server/index.js` validates production
configuration, connects MongoDB, checks the production database name and binds
to `0.0.0.0` on `PORT`.

## Repository map

- `client/src/api/`: HTTP client and feature API functions.
- `client/src/auth/`: authentication context and protected/role-aware routes.
- `client/src/components/`: shared navigation, forms, dialogs, tables and AI
  result presentation.
- `client/src/pages/`: public pages and authenticated dashboard, change,
  verification, demo, extension, audit, AI and settings screens.
- `server/auth/`: JWT signing and authentication/authorization middleware.
- `server/config/`: MongoDB connection and runtime checks.
- `server/lib/`: Zod validation and centralized error handling.
- `server/models/`: Mongoose persistence models.
- `server/routes/`: authentication, change, service, demo, verification,
  extension, audit, dashboard, health and AI APIs.
- `server/verification/`: fixed demo-target registry and HTTP verifier.
- `server/ai/`: optional OpenRouter client, response schemas and deterministic
  rule-based fallbacks.
- `server/scripts/`: development seed and separately guarded production seed.

## Persistence model

- `User` has a unique email, bcrypt password hash and `engineer` or `team_lead`
  role. Public registration only creates engineers.
- `InfrastructureService` defines supported service keys and metadata.
- `DemoServiceState` stores simulated configuration by `{ owner, serviceKey }`;
  a unique compound index isolates each user's lab.
- `Change` references its owner and a registered service key. It stores the
  temporary state description, risk, expiry, supported revert condition,
  verification summary, embedded extension requests and embedded audit
  snapshots. Synthetic seed records use stable identifiers.
- `Verification` stores each attempt separately, including actor, expected and
  observed values, timing, outcome, failure information and synthetic/live
  execution mode.
- `Audit` stores searchable, separately queryable events linked to a change
  and actor.
- `AIAnalysis` and `AIUsage` are optional; they store sourced advisory results
  and atomic daily usage counters. Neither is required for core application
  operation.

## Request and authorization flow

1. Express applies Helmet, configured CORS, the global rate limiter, a 10 KB
   JSON body limit and control-character sanitization.
2. Public health and authentication endpoints are mounted separately.
   Protected routers apply JWT authentication and enforce role and
   change-ownership rules at the route level.
3. Request bodies and query inputs are parsed with Zod or explicit allowlists.
   State transitions use dedicated endpoints rather than mass assignment.
4. Errors are normalized by the centralized error handler; production
   responses do not include stack traces.

JWT access tokens are signed server-side and expire. The SPA keeps the access
token in browser storage and sends it in the `Authorization` header; the
application does not depend on cross-origin cookies.

## Change and verification lifecycle

- New changes begin as `active` and belong to the authenticated user unless a
  team lead explicitly assigns an owner.
- Expiry is derived from `expiresAt`; expired open changes are surfaced as
  overdue. A failed verification records evidence and leaves the change open.
- Verification accepts a change ID only. The server resolves its service key
  through the fixed `DEMO_KEYS` registry and sends an authenticated HTTP
  request to the application's loopback snapshot endpoint. Client-supplied
  URLs are not used.
- The verifier rejects redirects, bounds response size, applies a timeout and
  compares the observed supported state field against the immutable revert
  condition. Successful verification closes as `closed_verified`.
- Only team leads can manually close; that result is recorded as
  `closed_unverified` and is not counted as a verified closure.
- Extension requests are embedded in their change. Team-lead review updates
  expiry only when approved; rejection preserves it. Change transitions and
  verification attempts create audit records.

## Dashboard and optional AI

Dashboard APIs aggregate actual MongoDB records and scope engineers to their
own changes while team leads can see all changes. The UI refreshes analytics
after relevant mutations and supports loading, empty, error and retry states.

OpenRouter is optional and is never called automatically on page load. Only
the exact `openrouter/free` model is permitted. Provider prompts contain
allowlisted metadata only; free-text titles, descriptions, reasons, rollback
instructions, current/previous/expected values and audit comments are excluded
because they may contain credentials. AI responses are schema-validated,
persisted with their source and remain recommendations only. Deterministic
fallbacks work without provider credentials or connectivity.

## Development, testing and deployment

Development seeding is idempotent and development-database guarded. The
separate production seeder requires `NODE_ENV=production`, a dedicated
`MONGODB_PROD_URI`, an exact `putback_prod` database name and an interactive
typed confirmation. Neither seed runs at application startup. The production
seed has not been executed.

Jest/Supertest tests use isolated MongoDB databases. Playwright smoke tests are
configured in `client/e2e`; a final E2E run has not been completed. The
application can be deployed either as one Embarko Node service that serves the
React build and Express API, or as a Vercel static client with a Render API.
Both use MongoDB Atlas database `putback_prod`. Neither deployment has been
verified in production; see [`DEPLOYMENT.md`](./DEPLOYMENT.md) for environment
and operator steps.

# PutBack Project Checklist

> **Last Updated:** 16 December 2026
> **Status:** Phase 3 and Phase 4 implementation verified; deployment and browser automation remain incomplete

---

## Phase 1: Setup & Auth (≈12 hours)

### Backend Setup
- [ ] Initialize Node/Express project (`server/`)
- [ ] Install dependencies: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `zod`, `helmet`, `cors`, `express-rate-limit`, `dotenv`
- [ ] Configure TypeScript or ESLint + Prettier
- [x] Set up MongoDB connection with Mongoose
- [ ] Create `.env.example` with all required variables
- [ ] Add `.env` to `.gitignore`

### Auth Implementation
- [x] Create `User` Mongoose model with indexes
- [x] Implement bcrypt password hashing (12+ rounds)
- [x] Create JWT token generation (access + optional refresh)
- [x] Build `POST /api/auth/register` with Zod validation
- [x] Build `POST /api/auth/login` with Zod validation
- [ ] Build `POST /api/auth/refresh` (optional)
- [ ] Build `POST /api/auth/logout`
- [x] Create `requireAuth` middleware (JWT verification)
- [x] Create `requireRole('engineer' | 'team_lead')` middleware
- [ ] Unit tests: registration, login, invalid credentials, token validation

### Frontend Setup
- [ ] Initialize Vite React project (`client/`)
- [ ] Install: `react`, `react-dom`, `react-router-dom`, `axios`, `zustand`, `tailwindcss`, `@shadcn/ui` components
- [ ] Configure Tailwind CSS + shadcn/ui
- [x] Set up Axios instance with interceptor for JWT
- [x] Create AuthContext (login state, user, token)
- [x] Build Login page with form validation
- [x] Build ProtectedRoute wrapper
- [x] Build basic Dashboard page (protected)
- [x] Connect frontend auth to backend API

### Verification (Phase 1)
- [ ] `npm test` passes auth unit tests
- [ ] Manual: register engineer → login → see dashboard
- [ ] Manual: register team lead → login → see dashboard

---

## Phase 2: Change Management (≈18 hours)

### Backend - Change Schema & Routes
- [x] Create `Change` Mongoose model with all fields, relationships, indexes
- [x] Define Zod schemas: createChange, updateChange, listChanges query
- [x] Build `GET /api/changes` with filters, pagination, sorting
- [x] Build `GET /api/changes/:id`
- [x] Build `POST /api/changes` (owner = authenticated user)
- [x] Build `PATCH /api/changes/:id` (role-based: owner or team lead)
- [x] Create `changeOwnerCheck` middleware
- [ ] Unit tests: CRUD operations, role restrictions, validation

### Frontend - Change UI
- [ ] Build ChangeList page with:
  - [ ] Table/grid display
  - [ ] Search (title, description, target)
  - [ ] Filters (status, changeType, date range)
  - [ ] Pagination
  - [ ] Sort by column
- [ ] Build CreateChange form (modal or page)
- [ ] Build ChangeDetail view (click row → detail)
- [ ] Role-aware UI: hide team lead actions from engineers
- [ ] Integration tests: create → list → view → edit

### Verification (Phase 2)
- [ ] `npm test` passes change CRUD tests
- [ ] Engineer can create change, see own in list
- [ ] Team lead sees all changes
- [ ] Engineer cannot edit other's changes
- [ ] Team lead can edit any change

---

## Phase 3: Verification Engine & Demo Lab (≈18 hours)

### Demo Infrastructure Lab
- [x] Create in-memory/JSON state store for targets
- [x] Pre-populate targets: `production-web-01`, `staging-db`, `feature-flag-service`, `api-gateway`
- [x] Each target has configurable state (logLevel, mode, flag, replicas)
- [x] State persists across requests (file or memory)
- [ ] Helper to mutate state for testing (simulate config change)

### Verification Engine
- [ ] Build server-side `VERIFICATION_ALLOWLIST` from env
- [ ] Implement `safeHttpCheck(url, expectedValue)`:
  - [ ] 5-second timeout (AbortController)
  - [ ] Max 3 same-origin redirects
  - [ ] DNS rebinding protection (resolve once, validate IP)
  - [ ] IP allowlist (private CIDRs only)
  - [ ] Max response size 1MB
  - [ ] TLS verification (prod)
- [x] Build `POST /api/changes/:id/verify` endpoint:
  - [ ] Lookup target from allowlist
  - [ ] Call `safeHttpCheck` with `currentValue`
  - [ ] On success: `status = 'verified'`, `verification.status = 'success'`
  - [ ] On failure: `verification.status = 'failed'`
  - [ ] Atomic update with audit log
- [x] Overdue calculation: `expiresAt < now && status != 'verified'` → `status = 'overdue'`
- [x] Background job or on-read computation for overdue flag

### Frontend - Verification UI
- [x] Add "Verify" button on pending changes
- [x] Show verification status badge (pending/success/failed)
- [x] Display last verification attempt time
- [x] Show overdue indicator (red highlight)
- [ ] Dashboard: overdue count, charts (Recharts)

### Verification (Phase 3)
- [ ] `npm test` passes verification tests
- [ ] HTTP check succeeds when target state matches
- [ ] HTTP check fails when target state mismatches
- [ ] Overdue flag appears correctly
- [ ] Demo lab state persists across verification runs

---

## Phase 4: Extensions & Audit (≈12 hours)

### Backend - Extensions
- [x] Extension request embedded in Change schema (or separate model)
- [x] Build `POST /api/changes/:id/extend` (engineer)
- [x] Build `PATCH /api/extensions/:id` (team lead approve/reject)
- [x] On approve: update `change.expiresAt`, log audit
- [x] On reject: keep original expiry, log audit

### Backend - Manual Close
- [x] Build `POST /api/changes/:id/close` (engineer own, team lead any)
- [x] Require reason, set `status = 'closed'`, log audit

### Backend - Audit Logging
- [x] Audit entries for ALL state changes:
  - [ ] created, status_changed, verified, rolled_back, closed
  - [ ] extension_requested, extension_approved, extension_rejected
- [x] Build `GET /api/audit` with filters, pagination

### Frontend - Extensions & Audit UI
- [x] "Request Extension" button on engineer's changes
- [x] Extension form: new expiry date, reason
- [x] Team Lead panel: pending extensions list, approve/reject buttons
- [x] "Close Change" button with reason modal
- [x] Audit log page (team lead) or per-change audit (engineer)

### Verification (Phase 4)
- [ ] `npm test` passes extension/audit tests
- [ ] Engineer requests extension → appears in team lead panel
- [ ] Team lead approves → expiry updated, audit logged
- [ ] Team lead rejects → expiry unchanged, audit logged
- [ ] Manual close works, audit logged
- [ ] Audit log shows complete history

---

## Phase 5: Polish, Security, Documentation (≈12 hours)

### Security Hardening
- [x] Helmet middleware with CSP configured
- [x] CORS restricted to `CLIENT_URL` only
- [x] General rate limiting configured
- [x] Centralized error handler (no stack traces in prod)
- [x] Zod validation on implemented routes with consistent error format
- [x] Server-side control-character sanitization on text fields
- [ ] SSRF verification: confirm client never supplies URLs

### Environment & Config
- [x] `.env.example` complete with required placeholders
- [ ] `.gitignore` includes `.env`, `node_modules`, `dist`, `.vercel`, `.render`
- [ ] Root `package.json` with scripts: `dev`, `build`, `test`, `test:e2e`, `start`

### Documentation Files (ALL 5 REQUIRED)
- [ ] `docs/ARCHITECTURE.md` — System architecture, data models, deployment
- [ ] `docs/API.md` — Complete REST API reference with examples
- [ ] `docs/SECURITY.md` — Security practices, SSRF prevention, headers, audit
- [ ] `docs/CODE0_USAGE.md` — How to use CodeZero for this project
- [ ] `PROJECT_CHECKLIST.md` — This file

### Testing Baseline
- [ ] Playwright config with baseURL
- [ ] E2E test: engineer login → create change → verify → see status
- [ ] E2E test: team lead login → approve extension → verify audit
- [ ] E2E test: unauthenticated access → redirect to login
- [ ] Coverage: 80% overall, 70% per file (Jest)
- [x] `npm test` passes integration tests
- [ ] `npm run test:e2e` passes (Playwright)
- [x] `npm run build` succeeds (Vite production build)

### Final Verification
- [ ] All 5 doc files exist and are complete
- [ ] Manual end-to-end flow works:
  - [ ] Register engineer, create change, trigger verification
  - [ ] Change goes from pending → verified (or overdue)
  - [ ] Request extension, team lead approves
  - [ ] Close change manually
  - [ ] View audit log
- [ ] No console errors in browser
- [ ] No security warnings in `npm audit` (or documented exceptions)

---

## Optional: AI Risk Analysis (Post-MVP)

- [ ] OpenRouter client with free model
- [ ] `POST /api/ai/risk-analysis` endpoint
- [ ] Zod validation + rate limiting (10/hour/user)
- [ ] Frontend: "Analyze Risk" button on change detail
- [ ] Display risk level, recommendations, summary

---

## Deployment Readiness

### Vercel (Frontend)
- [ ] `vercel.json` configured
- [ ] Build command: `npm run build`
- [ ] Output directory: `client/dist`
- [ ] Environment variables set in Vercel dashboard

### Render (Backend)
- [ ] `render.yaml` or dashboard config
- [ ] Build command: `npm install`
- [ ] Start command: `node server/index.js`
- [ ] Environment variables set in Render dashboard
- [ ] Health check endpoint: `GET /api/health`

### MongoDB Atlas
- [ ] Cluster created (free tier M0)
- [ ] Database user with read/write
- [ ] Network access: Render IP or VPC peering
- [ ] Connection string in `MONGODB_URI`

---

## Definition of Done (MVP)

> The MVP is complete when:
> 1. Engineer can register, login, create a temporary infrastructure change
> 2. Change tracks expiry and shows overdue status
> 3. HTTP verification check runs against server allowlist
> 4. Change status transitions: pending → verified (on success)
> 5. Engineer can request extension; team lead approves/rejects
> 6. Change can be manually closed (unverified)
> 7. All actions logged in audit trail
> 8. All 5 documentation files exist
> 9. `npm test` and `npm run test:e2e` pass
> 10. Application deploys to Vercel + Render + Atlas

---

## Notes

- Update this checklist as tasks are completed
- Check off items in order; dependencies exist (e.g., Phase 2 needs Phase 1 auth)
- Use `code0__code0_task_complete` with evidence when marking tasks done
- Keep this file in sync with actual progress

## Phase 5: Secure Revert Verification (Verified 16 December 2026)

- [x] Demo infrastructure lab with eight active services
- [x] Per-user MongoDB demo state isolation
- [x] Server-controlled verification target registry
- [x] Internal verification endpoint authentication
- [x] 5-second timeout, redirect rejection and 1MB response limit
- [x] Failed attempts remain active
- [x] Successful attempts close changes as `closed_verified`
- [x] Verification history and global verification APIs
- [x] Duplicate closure and concurrent transition protection
- [x] Engineer extension requests and lead approve/reject workflows
- [x] Lead-only `closed_unverified` manual closure
- [x] Audit persistence for verification and closure decisions
- [x] 12 isolated integration tests passed
- [x] Live end-to-end failed/successful verification workflow executed
- [ ] Playwright browser automation
- [ ] External deployment verification

Verified live workflow:

- Change `6b22ab71aaced7eab44c5e27`
- Failed attempt: change remained `active`
- Reverted API Gateway debug state: `debugEnabled=false`
- Successful attempt: change became `closed_verified`
- Verification history: 2 persisted attempts
- Database: 2 verification documents and 4 audit documents after the demonstration

## Phase 6: MongoDB Seeding and Dashboard Analytics (Verified 16 December 2026)

- [x] Idempotent synthetic seed script
- [x] Eight active infrastructure services with metadata
- [x] 40 synthetic changes in the required distribution
- [x] 37 synthetic verification attempts, including failed retries and synthetic timeout/network cases
- [x] Eight extension requests: 3 pending, 3 approved, 2 rejected
- [x] 165 synthetic audit events
- [x] Per-user demo state persistence
- [x] Dashboard summary, trends, risk, expiry, activity and service APIs
- [x] Frontend analytics loading, error, retry and empty states
- [x] Seed rerun twice with zero duplicate records; relative dates refreshed on existing synthetic records
- [x] Live dashboard endpoint validation
- [x] All six dashboard APIs validated against the connected development database
- [x] Integration suite: 13 tests passed
- [x] Production build succeeded; frontend lint completed with 0 errors and 6 warnings

Verified database totals:

- 6 users
- 4 synthetic accounts: 1 team lead and 3 engineers
- 15 infrastructure service documents, 8 active
- 8 active synthetic catalog services
- 48 persisted demo state documents
- 41 changes, of which 40 are synthetic
- 39 verification documents, of which 37 are synthetic
- 169 audit documents, of which 165 are synthetic

Verified synthetic distribution:

- 16 active
- 8 overdue
- 12 closed verified
- 4 closed unverified
- 3 pending, 3 approved and 2 rejected extensions

Verified live team-lead dashboard statistics:

- 41 total changes
- 24 active changes
- 6 due within 24 hours
- 8 overdue changes
- 13 verified closures
- 4 unverified closures
- 3 pending extension requests
- 69.2% verification success rate
- 85.5 average closure hours

Database relationship checks found no orphan synthetic audit or verification
references. Synthetic history contained no future timestamps. Manual
`closed_unverified` records were excluded from verified-closure counts.

## Verified Implementation Results (16 December 2026)

- Database seed: idempotent rerun created 0 additional users/services and preserved totals of 4 users and 8 services.
- Database document counts: 4 users, 8 infrastructure services, 0 changes, 0 audit entries.
- Integration tests: 1 suite passed, 7 tests passed.
- Frontend lint: completed with 0 errors and 4 existing/react warnings.
- Production build: Vite build succeeded.
- Runtime health: `/api/health` returned healthy with MongoDB connected.
- Remaining blockers: no verified Playwright browser suite, no deployment configuration execution, and no live OpenRouter requests.
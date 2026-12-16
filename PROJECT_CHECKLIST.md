# PutBack Project Checklist

> **Last Updated:** Architecture Plan Submitted (Work ID: 6b228887ad5632a2415f2606)
> **Status:** Planning Phase — Awaiting Implementation

---

## Phase 1: Setup & Auth (≈12 hours)

### Backend Setup
- [ ] Initialize Node/Express project (`server/`)
- [ ] Install dependencies: `express`, `mongoose`, `bcryptjs`, `jsonwebtoken`, `zod`, `helmet`, `cors`, `express-rate-limit`, `dotenv`
- [ ] Configure TypeScript or ESLint + Prettier
- [ ] Set up MongoDB connection with Mongoose
- [ ] Create `.env.example` with all required variables
- [ ] Add `.env` to `.gitignore`

### Auth Implementation
- [ ] Create `User` Mongoose model with indexes
- [ ] Implement bcrypt password hashing (12+ rounds)
- [ ] Create JWT token generation (access + optional refresh)
- [ ] Build `POST /api/auth/register` with Zod validation
- [ ] Build `POST /api/auth/login` with Zod validation
- [ ] Build `POST /api/auth/refresh` (optional)
- [ ] Build `POST /api/auth/logout`
- [ ] Create `requireAuth` middleware (JWT verification)
- [ ] Create `requireRole('engineer' | 'team_lead')` middleware
- [ ] Unit tests: registration, login, invalid credentials, token validation

### Frontend Setup
- [ ] Initialize Vite React project (`client/`)
- [ ] Install: `react`, `react-dom`, `react-router-dom`, `axios`, `zustand`, `tailwindcss`, `@shadcn/ui` components
- [ ] Configure Tailwind CSS + shadcn/ui
- [ ] Set up Axios instance with interceptor for JWT
- [ ] Create AuthContext (login state, user, token)
- [ ] Build Login page with form validation
- [ ] Build ProtectedRoute wrapper
- [ ] Build basic Dashboard page (protected)
- [ ] Connect frontend auth to backend API

### Verification (Phase 1)
- [ ] `npm test` passes auth unit tests
- [ ] Manual: register engineer → login → see dashboard
- [ ] Manual: register team lead → login → see dashboard

---

## Phase 2: Change Management (≈18 hours)

### Backend - Change Schema & Routes
- [ ] Create `Change` Mongoose model with all fields, relationships, indexes
- [ ] Define Zod schemas: createChange, updateChange, listChanges query
- [ ] Build `GET /api/changes` with filters, pagination, sorting
- [ ] Build `GET /api/changes/:id`
- [ ] Build `POST /api/changes` (owner = authenticated user)
- [ ] Build `PATCH /api/changes/:id` (role-based: owner or team lead)
- [ ] Create `changeOwnerCheck` middleware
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
- [ ] Create in-memory/JSON state store for targets
- [ ] Pre-populate targets: `production-web-01`, `staging-db`, `feature-flag-service`, `api-gateway`
- [ ] Each target has configurable state (logLevel, mode, flag, replicas)
- [ ] State persists across requests (file or memory)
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
- [ ] Build `POST /api/changes/:id/verify` endpoint:
  - [ ] Lookup target from allowlist
  - [ ] Call `safeHttpCheck` with `currentValue`
  - [ ] On success: `status = 'verified'`, `verification.status = 'success'`
  - [ ] On failure: `verification.status = 'failed'`
  - [ ] Atomic update with audit log
- [ ] Overdue calculation: `expiresAt < now && status != 'verified'` → `status = 'overdue'`
- [ ] Background job or on-read computation for overdue flag

### Frontend - Verification UI
- [ ] Add "Verify" button on pending changes
- [ ] Show verification status badge (pending/success/failed)
- [ ] Display last verification attempt time
- [ ] Show overdue indicator (red highlight)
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
- [ ] Extension request embedded in Change schema (or separate model)
- [ ] Build `POST /api/changes/:id/extend` (engineer)
- [ ] Build `PATCH /api/extensions/:id` (team lead approve/reject)
- [ ] On approve: update `change.expiresAt`, log audit
- [ ] On reject: keep original expiry, log audit

### Backend - Manual Close
- [ ] Build `POST /api/changes/:id/close` (engineer own, team lead any)
- [ ] Require reason, set `status = 'closed'`, log audit

### Backend - Audit Logging
- [ ] Audit entries for ALL state changes:
  - [ ] created, status_changed, verified, rolled_back, closed
  - [ ] extension_requested, extension_approved, extension_rejected
- [ ] Build `GET /api/audit` with filters, pagination

### Frontend - Extensions & Audit UI
- [ ] "Request Extension" button on engineer's changes
- [ ] Extension form: new expiry date, reason
- [ ] Team Lead panel: pending extensions list, approve/reject buttons
- [ ] "Close Change" button with reason modal
- [ ] Audit log page (team lead) or per-change audit (engineer)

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
- [ ] Helmet middleware with CSP configured
- [ ] CORS restricted to `CLIENT_URL` only
- [ ] Rate limiting: auth (10/15min), verification (5/min/user), general (100/min)
- [ ] Centralized error handler (no stack traces in prod)
- [ ] Zod validation on ALL routes with consistent error format
- [ ] Input sanitization (DOMPurify) on text fields
- [ ] SSRF verification: confirm client never supplies URLs

### Environment & Config
- [ ] `.env.example` complete with comments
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
- [ ] `npm test` passes (unit + integration)
- [ ] `npm run test:e2e` passes (Playwright)
- [ ] `npm run build` succeeds (Vite production build)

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
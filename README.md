# PutBack

Evidence-based infrastructure change management using a React/Vite client,
Express API, and MongoDB/Mongoose.

## Local setup

1. Install all dependencies with `npm run install:all`.
2. Configure `server/.env` and `client/.env`; safe examples are in each
   package's `.env.example`.
3. Start both applications with `npm run dev`. The API listens on port 5000 and
   the Vite client on port 5173.

The API can start without `MONGODB_URI` for health-only local work; it logs a
warning and reports the database as disconnected.

## Scripts

- `npm run dev` — start client and API together
- `npm run build` — install client/server packages and build the Vite client for deployment
- `npm test` — run Jest/Supertest integration tests
- `npm run test:e2e` — run Playwright tests when browser configuration is available
- `npm run seed` — idempotently seed the demo users, eight services, synthetic Phase 6 changes,
  audit events, verification evidence and extension requests

## Deployment

The app can run as one Embarko Node service: Express serves the compiled
React/Vite routes and the `/api` endpoints from the same origin, with MongoDB
Atlas as the persistent database. The existing Vercel + Render option remains
available. See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the manual
Embarko archive command, required environment settings and deployment checks.
No deployment credentials belong in the repository or source archive.

## Synthetic seed and dashboard analytics

Run `npm run seed` only against a development database. The script requires
`NODE_ENV=development` and a database name matching `SEED_DATABASE_NAME`
(defaults to `PutBack`). It creates or updates records identified by stable synthetic IDs (and reuses the configured service keys),
without deleting or deactivating unrelated records. Any newly seeded account
receives a random password unless `DEMO_SEED_PASSWORD` is configured;
the seed command does not print passwords or database credentials.

The seed dataset includes one synthetic team lead, three synthetic engineers,
eight active infrastructure services, 40 changes, eight extension requests,
at least 25 verification attempts, and at least 75 audit events. Seeded
verification history is explicitly synthetic and is not live HTTP evidence.
Current database counts and the checked dashboard metrics are recorded in
[docs/TESTING.md](./docs/TESTING.md).

To sign in to the existing synthetic accounts, set a private
`DEMO_SEED_PASSWORD` in `server/.env` that meets the registration password
policy, then run `npm run seed` in the guarded development database. The seed
command hashes and applies that password only to its existing synthetic demo
accounts; it refuses to overwrite an account not marked synthetic. Do not
commit or share the configured value.

For an engineer-scoped account with sample records, set
`DEMO_ACCOUNT_PASSWORD` in `server/.env` and rerun the seed command. This
creates/reuses `demo@gmail.com` as a synthetic engineer and assigns it five
representative synthetic changes. This development-only seed setting does not
weaken public registration requirements.

Production demonstration data uses a separate, reviewed
`npm run seed:production --prefix server` command and a dedicated
`server/.env.production` file. It requires the exact `putback_prod` database
and interactive confirmation, is never run at deployment or startup, and has
not been executed. Follow [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md); do not
reuse development credentials for public demo access.

Authenticated dashboard APIs are under `/api/dashboard`: summary, trends,
risk distribution, upcoming expiries, recent activity, and service breakdown.
Metrics are calculated from MongoDB records and scoped to the signed-in
engineer's changes or all changes for team leads.

## Application interface

The current React/Vite client includes an original graphite-and-emerald public
landing page, engineer-only self-registration and login, a protected
role-aware workspace, dashboard analytics, a searchable change ledger, change
details and evidence, verification history, the per-user Demo Lab, extension
reviews, audit history, and settings. These screens use the Express APIs;
illustrative landing-page content is explicitly labeled and is not live
verification evidence. OpenRouter remains optional.

The change ledger supports search, status, service, environment, risk, sorting,
and pagination. Engineers may update their own permitted descriptive fields;
owners, expiry, status, and immutable verification conditions remain
server-controlled. Public registration always provisions an engineer; team
lead accounts must be provisioned by trusted server-side tooling such as the
seed workflow.

The authenticated Change Ledger, Demo Lab and PutBack Intelligence pages were
checked at requested CSS widths of 390, 768, 1024 and 1440 pixels. At 390px,
the top-bar search is hidden, the document cannot pan horizontally, and the
ledger retains its own horizontally scrollable table. This focused responsive
check is not a full end-to-end route audit; see
[docs/TESTING.md](./docs/TESTING.md) for current test results and limitations.

## Optional PutBack Intelligence

The Intelligence workbench and contextual controls on draft, change-detail,
and overdue-change screens issue AI requests only after a user explicitly
clicks an analysis action. The authenticated server routes validate and persist
structured recommendations. With no API key or unavailable provider, the same
features return deterministic, clearly labeled rule-based recommendations.
Provider status is configuration-only and does not call OpenRouter.
Only allowlisted metadata is included in provider prompts; titles,
descriptions, reasons, rollback instructions, operational values, expected
values and audit comments are excluded because they may contain credentials.

Set `OPENROUTER_API_KEY` on the server only. The integration permits only
`OPENROUTER_MODEL=openrouter/free`; it never buys credits or switches to paid
models. Provider usage is capped at five requests per user per UTC day and
`OPENROUTER_DAILY_GLOBAL_LIMIT` (default 10) for the application. Set
`OPENROUTER_TIMEOUT_MS` to configure the bounded provider timeout. AI output
is advisory: it cannot change infrastructure, approve extensions, modify
permissions, or determine verification success. No live OpenRouter requests
were made as part of this implementation or validation.

## AI-Assisted Development — Code0

Frigga Cloud's Code0 VS Code extension was used during the development of PutBack for:

1. **Application Architecture and Planning** — MERN architecture, database schemas, API design and development planning.
2. **Change Management API Planning** — Task decomposition, API structure, validation and authorization planning.

Code0 was configured with OpenRouter's free-model provider. Further implementation continued using Antigravity after the daily free-model limit was reached.

Detailed contributions, independent verification and supporting screenshots are available in [Code0 Development Documentation](docs/CODE0_USAGE.md).

### Code0 Evidence

**Activity 1 — Architecture Planning**

![Architecture Planning](docs/code0-evidence/01-architecture.png)

**Activity 2 — API Development Planning**

![API Planning](docs/code0-evidence/02-api-planning.png)

## Project Links

- **Live Application:** https://putback-mern.embarko.app
- **GitHub Repository:** https://github.com/suprajushivajji/putback-mern
- **Code0 Development Experience:** [View Documentation](docs/CODE0_USAGE.md)
- **Application Screenshots:** [View Screenshots](docs/screenshots/)
- **Testing Documentation:** [View Test Results](docs/TESTING.md)
- **Application Architecture:** [View Architecture](docs/ARCHITECTURE.md)
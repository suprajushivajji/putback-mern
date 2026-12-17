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
- `npm run build` — build the Vite client
- `npm test` — run Jest/Supertest integration tests
- `npm run test:e2e` — run Playwright tests when browser configuration is available
- `npm run seed` — idempotently seed the demo users, eight services, synthetic Phase 6 changes,
  audit events, verification evidence and extension requests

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

Authenticated dashboard APIs are under `/api/dashboard`: summary, trends,
risk distribution, upcoming expiries, recent activity, and service breakdown.
Metrics are calculated from MongoDB records and scoped to the signed-in
engineer's changes or all changes for team leads.

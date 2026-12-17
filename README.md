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

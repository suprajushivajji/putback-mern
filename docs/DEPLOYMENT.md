# PutBack Deployment

PutBack deploys as a Vite static site on Vercel, an Express API on Render, and
MongoDB Atlas. The production database name is `putback_prod`. OpenRouter is
optional and is not required for startup.

## Render API

The root [render.yaml](../render.yaml) installs the server dependencies,
starts `server/index.js`, configures one trusted reverse-proxy hop, and uses
`GET /api/health` as its health check. Set these values as Render environment
variables; do not commit them:

- `MONGODB_URI`: Atlas URI with the database path set to `putback_prod`.
- `JWT_SECRET`: at least 32 bytes of randomly generated secret material.
- `INTERNAL_DEMO_SECRET`: a separate secret of at least 32 bytes.
- `CLIENT_URL`: the exact Vercel HTTPS origin; comma-separated HTTPS origins
  are supported for an explicitly reviewed deployment.
- `NODE_ENV=production` and `TRUST_PROXY_HOPS=1` are defined by the blueprint.
- `PORT` is supplied by Render. The API binds to `0.0.0.0`.

The API refuses production startup if required configuration is missing, a
client origin is not HTTPS, the proxy-hop count is invalid, or the connected
database is not exactly `putback_prod`. OpenRouter variables are optional.
JWTs are sent in the `Authorization` header and stored by the client; the app
does not rely on cross-site cookies.

## Vercel client

Configure the Vercel project root directory as `client`, build command as
`npm run build`, and output directory as `dist`. Set:

```text
VITE_API_URL=https://<your-render-service>.onrender.com/api
```

The client uses a same-origin `/api` fallback for development; Vite proxies it
to the local API. `client/vercel.json` provides SPA route rewrites and basic
browser security headers. No server secret belongs in Vercel.

## Production demonstration seed

Production seeding is separate from application startup and is never run by
Render deployment, server startup, or the ordinary `npm run seed` command.
The dedicated `npm run seed:production --prefix server` command:

- Reads only `server/.env.production`, never falls back to the development URI.
- Requires `NODE_ENV=production` and `MONGODB_PROD_URI`.
- Connects to inspect the actual database name before prompting; the configured
  Atlas credential must be write-capable for the subsequent inserts. The
  connection is not a read-only database role.
- Requires the connected database name to equal `putback_prod`.
- Requires an interactive terminal and the exact confirmation
  `putback_prod` before inserting records.
- Inserts only synthetic records with stable identifiers. It never deletes
  records or changes existing records; non-synthetic collisions stop the run.
- Generates inaccessible random passwords for new synthetic accounts and
  never prints passwords or connection strings.

Windows PowerShell preparation and execution:

```powershell
Copy-Item server\.env.production.example server\.env.production
notepad server\.env.production
npm run seed:production --prefix server
```

In the ignored local `server/.env.production`, replace the URI placeholder
with a restricted Atlas URI whose database path is exactly `putback_prod`.
The command prompts for the database name. Review the target and type
`putback_prod` only when the separate production database is intended. Do not
run this command against a development or test database.

The seed inserts four fictional accounts (one lead and three engineers), eight
services, per-user demo configurations, 40 changes in the documented lifecycle
distribution, eight extension requests, 25 synthetic verification attempts,
and their synthetic audit history. Seeded verification attempts are explicitly
marked synthetic and are not live HTTP evidence. The seed has not been run
against production as part of this audit; no production counts are claimed.

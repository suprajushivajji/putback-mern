# PutBack Deployment

PutBack can deploy as one Node service on Embarko: Express serves both the
compiled React/Vite SPA and the `/api` endpoints, while MongoDB Atlas remains
the application database. The production database name is `putback_prod`.
OpenRouter is optional and is not required for startup.

## Embarko single-service deployment

The official Embarko Node runtime installs the root dependencies, runs the
root `build` script when present, then runs `npm start`. The root `prebuild`
script installs client build dependencies (including Vite) and server runtime
dependencies from their package manifests and lockfiles; `build` compiles the
Vite client; `start` launches the Express server. Express serves
`client/dist` and falls back to `index.html` for React Router paths, while
unknown `/api` paths remain API 404 responses.

The client uses the relative `/api` base URL by default. No `VITE_API_URL`
build-time setting or separate frontend deployment is needed for Embarko.
Express listens on Embarko's `PORT` and binds `0.0.0.0`. The verification
engine reads that same runtime port and calls its fixed, authenticated
`127.0.0.1` snapshot route; it does not depend on a public API URL.

For Embarko's website upload flow, prepare a source-only folder at the
repository root:

```powershell
.\scripts\prepare-embarko-folder.ps1
```

It contains a top-level `package.json` plus the client and server package
manifests, lockfiles and runtime source. It excludes `.env*`, `node_modules`,
`.git`, `.code0`, `.embarko`, build/test output, documentation and tests; it
does not include a Dockerfile. The root manifest is minimized to build/start
scripts, without the repository's test-only root dependencies. Review this
folder before manually uploading it through Embarko's website.

Alternatively, create the documented tar.gz upload from a PowerShell session:

```powershell
.\scripts\package-embarko.ps1
```

For a manual HTTP upload, use the printed archive path. Change `$appName` if
Embarko reports that the suggested name is unavailable or reserved:

```powershell
$packageOutput = & .\scripts\package-embarko.ps1
$packageOutput
$archive = ($packageOutput |
  Where-Object { $_ -like 'Archive: *' } |
  Select-Object -First 1) -replace '^Archive: ', ''
$appName = 'putback-mern'
if (-not $env:DEPLOY_TOKEN) {
    throw 'Set DEPLOY_TOKEN in this PowerShell session before deploying.'
}
curl.exe -sS -X POST 'https://ship.embarko.ai/apps' `
  -H "X-App-Name: $appName" `
  -H 'X-Agent-Name: putback-operator' `
  -H 'X-App-Type: Developer Tool' `
  -H 'X-App-Summary: Temporary infrastructure changes with auditable, server-side revert verification.' `
  -H 'X-Deploy-Note: Initial single-service deployment; Express serves the React app and API from one process.' `
  --oauth2-bearer $env:DEPLOY_TOKEN `
  -F "source=@$archive"
```

Keep the deploy token out of command history, scripts and source archives.
After the first successful deployment, save the returned `app.id` as `appId`
in a top-level `embarko.json` for future redeploys. The app ID is only known
after Embarko creates the app, so no placeholder `embarko.json` is committed.
For later deploys, preserve the current deployment base ID as described in
Embarko's deploy documentation and send it as `X-Base-Deployment`; do not
silently overwrite a newer live deployment.

Configure these values in the Embarko app's environment settings after the
app exists; never put them in the archive. Open the app in the Embarko
dashboard, choose **App setup**, then add the variables below. Enter secret
values directly into that settings page or a trusted secret manager; do not
paste them into source files, command history or chat.

- `NODE_ENV=production`
- `MONGODB_URI`: MongoDB Atlas URI for the separate `putback_prod` database.
- `JWT_SECRET`: independently generated random secret with at least 32 bytes.
- `INTERNAL_DEMO_SECRET`: a different random secret with at least 32 bytes.
- `CLIENT_URL`: exact HTTPS origin of this Embarko app, for example
  `https://<chosen-app-name>.embarko.app`.
- `TRUST_PROXY_HOPS=1`: expected single trusted reverse-proxy hop; confirm this
  against the deployed request topology before relying on IP-based rate limits.
- `OPENROUTER_API_KEY`: optional. Set only if AI is wanted; the backend remains
  restricted to `openrouter/free`.

Do not set `PORT`, `APP_NAME`, `APP_VERSION`, `DATA_DIR` or `STORAGE_URL`;
Embarko reserves these. The application stores business data in Atlas, not on
the deployment filesystem. Confirm that Atlas network access permits
connections from the Embarko service. Do not expose Atlas broadly just to make
the connection work. Same-origin browser API calls avoid cross-origin cookie
requirements; JWTs remain in the existing Authorization header.

The initial deployment should be checked for a live status, a successful
`/api/health` response with MongoDB connected, direct loading of `/login` or
`/dashboard`, and a real verification attempt. Do not treat an HTTP 200 alone
as proof that Atlas-backed application workflows work.

`embarko.json` is optional before the first deployment; this app has no
scheduled jobs and should remain public unless its owner explicitly chooses
Embarko's lock feature. No Embarko deployment or token operation was performed
while preparing this configuration.

## Existing Vercel and Render option

The existing separate Vercel frontend and Render API configuration remains
available below.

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

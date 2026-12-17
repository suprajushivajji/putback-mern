# PutBack Security

This document describes controls present in the repository and records
verification limits. It does not claim that a production deployment has been
tested.

## Authentication and authorization

- Passwords are hashed with bcryptjs (12 rounds); the password field is
  excluded from normal Mongoose selection and from JSON serialization.
- JWTs are signed with `JWT_SECRET`; access-token expiry defaults to 15
  minutes. Production startup requires at least 32 bytes of secret material.
- Public registration always provisions an engineer, regardless of any
  submitted role. Team-lead accounts require trusted provisioning.
- Protected routes verify the token and apply role and change-ownership checks.
  Engineers are limited to their own change records; team leads can access all
  records and review extensions.
- Change updates reject protected status, owner, expiry, verification and
  revert-condition fields. Verified closure is performed only by the
  server-side verification workflow; manual lead closure is
  `closed_unverified`.
- Tokens are sent in the Authorization header. The client stores the token in
  browser storage; logout removes it client-side. JWTs are stateless and cannot
  be revoked before expiry.

## Request protections

- Express uses Helmet, configured CORS, a global rate limit (default 100
  requests per minute), a 10 KB JSON body limit and control-character
  sanitization.
- AI routes have an additional 30 requests per minute limit. Provider calls
  are separately capped at five per user per UTC day and a configurable
  application-wide daily limit (default 10).
- Route payloads are validated with Zod or explicit allowlists. Database query
  operators and update objects are constructed server-side rather than taken
  directly from client input.
- Production errors return a generic 500 message; detailed failures are
  logged server-side. Logs must not be used to emit environment values,
  tokens, database URIs or provider credentials.
- React renders user strings as text; backend control-character stripping is
  not an HTML sanitizer and should not be treated as one.

## Verification target safety

The client submits a change ID, not a URL. The server resolves the service key
against the fixed `DEMO_KEYS` registry and requests the corresponding
authenticated loopback snapshot endpoint. The URL is formed server-side with
`127.0.0.1`; there is no client-controlled hostname or external target.

Verification rejects redirects, applies `VERIFICATION_TIMEOUT_MS` (default
five seconds), limits response size to 1 MB, validates the JSON shape and
compares the observed supported field with the stored revert condition.
Concurrent verification is guarded by a database lock and transaction. A
failed attempt remains open; only a successful observed match can close a
change as `closed_verified`.

## Optional OpenRouter integration

- The API key is server-only. Startup does not require OpenRouter.
- Only the exact `openrouter/free` model and the fixed HTTPS OpenRouter API
  origin/path are accepted. Redirects are rejected; output size and tokens are
  bounded; responses are validated with Zod.
- Provider prompts contain only allowlisted metadata (change type, registered
  service key, lifecycle status, risk, environment, expiry, supported
  verification field and audit action/timestamps). Titles, descriptions,
  reasons, rollback instructions, operational values, expected values and
  audit comments are excluded because free text may contain credentials.
- A security review found that the earlier prompt redaction could miss
  unlabeled credentials in free text. The context builder now excludes all
  free-text and operational-value fields. A mocked regression test asserts
  that unique sentinels in those fields do not appear in the provider prompt.
  No live OpenRouter request was made for this fix.
- AI results are advisory and cannot modify infrastructure, approve
  extensions, change permissions or determine verification success.

## Environment and production seed

Keep `.env` files local and ignored. Commit only placeholder examples. In
production, runtime validation requires a MongoDB URI, strong JWT and internal
demo secrets, HTTPS client origins, a valid proxy-hop count and the exact
database name `putback_prod`. OpenRouter remains optional.

The production demo seeder is separate from application startup and requires
`NODE_ENV=production`, `MONGODB_PROD_URI`, an exact connected database name of
`putback_prod` and interactive confirmation by typing that exact name. It
connects to the target database to verify its name before prompting; the
configured Atlas credential must be write-capable for the later insert phase.
No seed writes occur before confirmation. It creates only identified synthetic
records, refuses non-synthetic collisions, never deletes existing data and
does not print passwords or connection strings. This production command has
not been run.

## Audit history and known limits

Audit events reference actors and changes and are stored separately from
embedded change snapshots. The current Audit schema has a one-year TTL index;
deployment owners requiring longer retention must review and change that
policy deliberately before production use.

Other known limitations include no MFA, no server-side JWT revocation, no
completed lead-account browser audit, no final Playwright suite run, and no
production deployment verification. See [`TESTING.md`](./TESTING.md) and
[`DEPLOYMENT.md`](./DEPLOYMENT.md) for the executed checks and deployment
procedure.

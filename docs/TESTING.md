# Testing and Validation

## Automated checks

Latest validation after the AI prompt privacy fix and responsive CSS change:

- `npm test`: **4 suites, 34 tests passed**. Integration tests use isolated
  databases (`putback_integration_test` and `putback_ai_test`) derived from
  `MONGODB_URI`; they do not target the configured development database.
- `npm test -- --runTestsByPath tests/ai.test.js`: **1 suite, 15 tests passed**.
  OpenRouter responses are mocked; no live provider call was made.
- `npm run lint --prefix client`: **0 errors, 14 warnings**. Warnings cover
  existing React effect/memoization and fast-refresh rules.
- `npm run build`: **succeeded**. Vite reports a 924.62 kB minified JavaScript
  chunk, above its 500 kB advisory threshold.
- Production runtime configuration and production-seed guard tests are part
  of the full Jest run. They do not connect to `putback_prod`.

The configured Playwright E2E suite was not run in this final audit. Its
smoke-spec and configuration exist, but automated E2E status remains
unverified.

## Embarko local deployment-package validation (17 December 2026)

- `npm run build --prefix putback-deploy`: succeeded using the deployment
  folder's root build/start manifest and nested client/server lockfiles. The
  Vite JavaScript chunk is 924.60 kB and still raises its 500 kB advisory.
- `npm test`: **5 suites and 36 tests passed**, including tests for SPA deep
  link fallback, static asset serving and keeping unknown API routes as JSON
  404 responses.
- Local Express smoke check: `GET /login` returned `200 text/html`;
  `GET /api/not-a-route` returned `404 application/json`.
- The prepared `putback-deploy` folder contains 93 files. Environment files,
  dependency directories, build output, Git data, Code0 metadata, docs and
  tests were absent; the credential-pattern scan found no matches. Temporary
  build dependencies and client output were removed after the build check.
- The package installation reported zero dependency audit findings for both
  nested packages. Client lint was not rerun for this deployment-only change;
  the preceding lint result remains 0 errors and 14 warnings.

No Embarko upload, deployment-token operation, production Atlas connection or
live OpenRouter request was performed.

## Development database snapshot

Read-only inspection of the configured development database `PutBack`
reported:

| Collection | Total | Synthetic |
|---|---:|---:|
| Users | 7 | 5 |
| Infrastructure services | 15 | 8 |
| Demo service states | 56 | 40 |
| Changes | 42 | 40 |
| Verification attempts | 41 | 37 |
| Audit events | 177 | 170 |
| AI analyses | 0 | 0 |
| AI usage counters | 0 | 0 |

These are current development totals, not production seed counts. They include
the four Phase 6 demo accounts, the separate synthetic engineer demo account,
and live QA workflow records. No passwords, tokens or database credentials
are recorded here.

Relationship checks found zero missing references among change owners and
services, audit actors and changes, verification actors and changes, demo-state
owners and services, or extension requesters/reviewers. The eight extension
requests were distributed as 3 pending, 3 approved and 2 rejected. Manual
closures remained `closed_unverified`.

The development seed was run twice during the earlier Phase 6 validation; the
second run created no duplicates. The production seed was not run.

## Dashboard API snapshot

The six dashboard endpoints were queried read-only with a team-lead-scoped
token against the connected development database. All returned HTTP 200.
Current results:

- 42 total changes; 24 active-scope changes; 6 due within 24 hours; 8 overdue.
- 14 verified closures; 4 unverified closures; 3 pending extension requests.
- Verification success rate: 68.3%; average closure duration: 80.5 hours.
- Trends: 7 days = 18 created / 1 verified / 0 unverified; 14 days = 22 / 1 /
  0; 30 days = 42 / 13 / 4.
- Risk distribution: 18 medium, 16 high and 8 critical.
- Service breakdown includes all eight seeded service keys.

These figures are a time-specific database snapshot. `activeChanges` includes
pending, active and overdue records; overdue is derived from open status and
`expiresAt < now`. Verified closure counts only `closed_verified`, not manual
closures. Verification success rate includes synthetic verification history.

## Manual browser validation

The local application was used to perform the engineer verification workflow:

1. Enable API Gateway debug in the per-user Demo Lab.
2. Verify while the state differed from the saved baseline; the failed attempt
   was recorded and the change stayed active.
3. Restore the baseline in the Demo Lab and verify again; the change closed as
   `closed_verified`.
4. Confirm both attempts and corresponding audit history were persisted.
5. Confirm an expired browser token receives 401 and the UI returns to login.

The Change Ledger, Demo Lab and PutBack Intelligence pages were measured at
requested CSS widths of 390, 768, 1024 and 1440 pixels. At 390px the page
cannot pan horizontally, the global search is hidden, and the ledger's
internal table remains horizontally scrollable. This focused matrix does not
cover every route at every width.

The engineer was denied access to the lead-only Extension Approvals route.
The lead approval/rejection workflow was not browser-tested in this audit.
A rapid route sweep reached the configured global rate limit and received
transient 429 responses; the production limit was not raised for testing.

Screenshots are saved in `docs/screenshots/`. Login and registration captures
show signed-out forms. The extension-access screenshot documents the
engineer's expected role denial, not the team-lead interface.

## Security regression and provider limits

A static security review found that free-text change values could contain
unlabeled credentials and bypass the previous redaction before an explicit AI
request. Provider context now contains allowlisted metadata only. The AI test
suite asserts that unique sentinel values in title, description, reason,
current/previous value, rollback instructions and expected value are absent
from the mocked provider prompt.

No live OpenRouter requests were made. No production deployment or production
seed was executed. Production seed unit guards verify the environment and
confirmation requirements, but the seed has not been exercised against a
database.

## Reproducible commands

```powershell
npm test
npm test -- --runTestsByPath tests/ai.test.js
npm run lint --prefix client
npm run build
```

Do not point integration tests at a development or production database. The
test setup derives isolated database names from the local `MONGODB_URI`.

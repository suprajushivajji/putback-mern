# PutBack Testing

## Integration Tests

Run:

```bash
npm test
```

The Jest/Supertest suite uses an isolated MongoDB database derived from
`MONGODB_URI`. It covers authentication, change authorization, failed and
successful verification, timeout and redirect handling, invalid responses,
duplicate closure, concurrent verification, manual closure and extensions.

## Seed Validation

Run:

```bash
npm run seed
npm run seed
```

The seed is idempotent. It uses deterministic IDs for synthetic changes,
extensions, verifications and audits, refreshes synthetic relative timestamps,
and preserves unrelated user-created records. Two
consecutive validation runs created zero additional records because this
database already contained the seeded dataset. The script refuses to run unless
`NODE_ENV=development` and the connected database matches `SEED_DATABASE_NAME`
(default `PutBack`).

Synthetic evidence is explicitly labeled in verification records with
`synthetic=true` and `executionMode=synthetic`. It must not be represented as
a live HTTP verification.

## Seeded Dataset

Verified Phase 6 totals:

- 6 total users
- 4 synthetic-seed user accounts
- 15 infrastructure service documents
- 8 active infrastructure services
- 8 synthetic catalog services
- 48 demo state documents
- 32 synthetic demo states
- 41 total changes
- 40 synthetic changes
- 39 total verification records
- 37 synthetic verification records
- 169 total audit records
- 165 synthetic audit records

Synthetic change distribution:

- 10 active not due within 24 hours
- 6 active due within 24 hours
- 8 overdue
- 12 closed verified
- 4 closed unverified
- 3 pending extensions
- 3 approved extensions
- 2 rejected extensions

Synthetic verifications contain 26 passes and 11 failures, including timeout,
network-failure, condition-mismatch, and failed-then-successful examples. All
synthetic verification and audit actors and change references resolved during
validation; no synthetic verification or audit timestamp was in the future.
Approved extension expiry values matched their changes, and rejected requests
left the original expiry in effect.

## Dashboard Validation

The live team-lead dashboard returned:

- 41 total changes
- 24 active changes
- 6 due within 24 hours
- 8 overdue changes
- 13 verified closures
- 4 unverified closures
- 3 pending extensions
- 69.2% verification success rate
- 85.5 average closure hours

The dashboard endpoint check exercised all six APIs against the seeded MongoDB
database. It confirmed the three trend windows, eight service groups, and a
single normalized medium-risk group. The team-lead summary is a database
snapshot; counts can change as real changes and verification attempts are
created.

## Latest validation

- Seed command: succeeded twice; both runs created zero duplicates.
- Integration tests: 1 suite passed, 13 tests passed.
- Frontend lint: completed with 0 errors and 6 warnings.
- Production build: Vite build succeeded.

## Frontend Verification

```bash
npm run lint --prefix client
npm run build
```

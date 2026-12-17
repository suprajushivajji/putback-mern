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

The seed is idempotent. The first pass creates synthetic identifiers once; later
passes create zero additional synthetic changes, verifications or audit records.

Synthetic evidence is explicitly labeled in verification records with
`synthetic=true` and `executionMode=synthetic`. It must not be represented as
a live HTTP verification.

## Seeded Dataset

Verified Phase 6 totals:

- 6 total users
- 4 synthetic-seed user accounts
- 15 infrastructure service documents
- 8 active infrastructure services
- 48 demo state documents
- 32 synthetic demo states
- 41 total changes
- 40 synthetic changes
- 27 total verification records
- 25 synthetic verification records
- 117 total audit records
- 113 synthetic audit records

Synthetic change distribution:

- 16 active
- 8 overdue
- 12 closed verified
- 4 closed unverified
- 3 pending extensions
- 3 approved extensions
- 2 rejected extensions

## Dashboard Validation

The live team-lead dashboard returned:

- 41 total changes
- 24 active changes
- 6 due within 24 hours
- 8 overdue changes
- 13 verified closures
- 4 unverified closures
- 3 pending extensions
- 77.8% verification success rate
- 85.5 average closure hours

## Frontend Verification

```bash
npm run lint --prefix client
npm run build
```

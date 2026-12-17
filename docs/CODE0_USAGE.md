# PutBack — Code0 development experience

**Developer:** Supraj U Shivajji  
**Assessment:** Frigga Cloud — Software Developer Intern  
**Repository:** [suprajushivajji/putback-mern](https://github.com/suprajushivajji/putback-mern)  
**Tool:** Frigga Code0 (CodeZero) VS Code extension  
**Provider / model selection:** OpenRouter / Auto (free)

## Overview

PutBack is a MERN application for recording temporary infrastructure changes and verifying that a configured baseline has been restored. Code0 contributed to repository understanding, architectural planning and API task decomposition. Antigravity was used for subsequent implementation, integration and testing, particularly after Code0's free-model quota was exhausted. Contributions are distinguished throughout this document.

## Activity 1 — Architecture and development planning

**Date:** 16 December 2026  
**Work item:** `6b228887ad5632a2415f2606`

**Problem:** Design a maintainable full-stack application with authentication, an immutable verification condition, expiry tracking, audit history and role-based actions rather than a generic CRUD application.

**Prompt summary:** Inspect the repository and propose the MERN architecture, folder layout, Mongoose schemas, REST contracts, state transitions, authentication, security mitigations, testing strategy and a phased implementation plan. Create documentation after approval without implementing application code.

**Code0 contribution:** Code0 indexed the repository, created an architecture plan and recorded its approval. The evidence screenshot shows the plan covering the MERN architecture, schemas, API contracts, verification engine, security and testing; Code0 explicitly reported documentation-only work.

**Verification / review:** The uploaded repository contains `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/SECURITY.md` and `PROJECT_CHECKLIST.md`. Its current implementation follows the principal decisions: React/Vite, Express, Mongoose, server-side JWT authorization, fixed HTTP verification targets and distinct verified/unverified closure statuses. The documentation and source files were cross-checked during this submission-preparation review; this is not a claim that the developer personally ran additional tests.

**Developer's independent verification (complete before submission):** Open the architecture and API documents, trace a verification request from `client/src/api/operations.js` to `server/routes/changes.js`, `server/verification/engine.js` and `server/verification/targets.js`, and record the decisions personally checked. Add actual findings here.

**Outcome:** An approved architecture and documentation baseline guided implementation. No application code was attributed to this Code0 activity.

**Evidence:** [Architecture screenshot](code0-evidence/01-architecture.png)

![Code0 architecture planning](code0-evidence/01-architecture.png)

## Activity 2 — Change management API planning

**Date:** 16 December 2026  
**Work item:** `6b228887ad5632a2415f2606`

**Problem:** Break the change-management implementation into focused tasks while retaining validation, authorization and auditability.

**Prompt summary:** Inspect the models and middleware, plan change list/detail/create/update endpoints, services, expiry handling, permissions and audit records, and provide independently testable API behavior.

**Code0 contribution:** Code0 generated ten tasks covering the Change model, Zod validation, list/detail/create/update endpoints, extension and manual closure operations, service endpoints and audit endpoints. The screenshot records a free-model quota error (56 of 50 requests used) and the task panel at 0/10 at that moment. The later task note has three checked tasks, but the source archive does not establish their individual authorship or test results. Consequently, only API planning is claimed here; completed implementation is not attributed to Code0.

**Verification / review:** The repository's task note and screenshot were inspected. The final application contains `server/models/Change.js`, `server/lib/change.validation.js`, `server/routes/changes.js`, `server/routes/services.js`, `server/routes/audit.js`, `server/routes/extensions.js`, and tests covering validation, lifecycle and authorization. These files show the resulting implementation, not proof that Code0 authored them. Earlier development logs identify Antigravity as the subsequent implementation tool.

**Developer's independent verification (complete before submission):** Inspect `server/routes/changes.js` and execute the change-related integration tests against the isolated test database, or independently test a valid create operation and rejection of an unauthorized status change. Record the actual command, result and any corrections here.

**Outcome:** A ten-task API plan was produced. Free OpenRouter quota interrupted Code0 execution; development continued using Antigravity. No Code0 test execution or completed API implementation is claimed without supporting evidence.

**Evidence:** [API planning and quota screenshot](code0-evidence/02-api-planning.png)

![Code0 API planning and quota limit](code0-evidence/02-api-planning.png)

## Implementation and testing attribution

The source archive includes the working implementation, screenshots and documented Antigravity testing. `docs/TESTING.md` records a local deployment-package validation of 5 Jest suites and 36 passing tests, a successful production build, and an earlier client lint run with 0 errors and 14 warnings. These are recorded results, not tests rerun during this documentation review, and they are not attributed to Code0. The final automated Playwright run and live OpenRouter call were not recorded as completed in that testing document.

Code0's quota interruption is documented rather than hidden. The application was designed to work without a paid AI provider, and the optional in-app AI assistant has deterministic fallback recommendations.

## Summary and assessment status

This document records the two Code0 activities supported by the available project records and screenshots. Code0 helped establish the architecture and break the API work into manageable tasks; Antigravity supported subsequent implementation and testing after the OpenRouter free-model quota was exhausted. The developer's independent verification entries above must be completed using actual observations before submission.

The assessment requests 3–5 Code0 development activities. The two recorded activities do not yet meet that minimum; no additional activity is claimed without evidence.

# Contributor Guidance

## Project Architecture

- Read `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/SECURITY.md`, `docs/CODE0_USAGE.md`, and `PROJECT_CHECKLIST.md` before changing application behavior.
- Keep the system as a React/Vite client, Express API, and MongoDB/Mongoose backend.
- Do not replace the MERN stack with Next.js, Firebase, Supabase, or another hosted backend.
- Preserve existing architecture documents and `docs/code0-evidence/`.

## Development Workflow

- Antigravity is authorized to perform complete end-to-end application development.
- Antigravity may implement database models, authentication, REST APIs, verification services, frontend screens, MongoDB seed scripts, AI integration, debugging, testing, and deployment.
- VS Code, Code0, and Antigravity may be used together throughout development.
- Code0 must be genuinely used for 3–5 documented development activities as required by the Frigga Cloud assessment.
- Code0 activities may include architecture planning, API planning, implementation review, security analysis, debugging, refactoring, and automated test review.
- Code0 is not an exclusive implementation requirement.
- If Code0 or OpenRouter reaches its usage limits, continue development using Antigravity.
- Preserve all genuine Code0 contributions, screenshots, plans, and historical records.
- Accurately attribute contributions to the tools that performed them.
- Never fabricate Code0 approval, activity, evidence, or testing results.

## Application Implementation

- Project initialization is complete.
- Full application development is authorized.
- Implement all planned product screens and business logic.
- Complete unfinished development phases before introducing unnecessary features.
- Use real Express APIs and MongoDB persistence.
- Do not substitute frontend mock data for functional backend integration.
- Create realistic synthetic demonstration data using an idempotent MongoDB seed script.
- Maintain modular, readable, and reusable code.

## Frontend Design

- Build a premium, responsive, developer-oriented SaaS interface.
- Follow the PutBack design system defined in `DESIGN.md`.
- Use design inspiration from Scrolltide, Navbar Gallery, Footer Design, CTA Gallery, Refero Styles, Supahero, and 3dicons.
- Use original layouts and appropriately licensed assets.
- Implement functional navigation, forms, dashboards, loading states, error states, and accessible interactions.

## AI Integration

- Keep OpenRouter optional.
- Use only the configured `openrouter/free` model.
- Never use paid APIs or automatically switch to paid models.
- Implement deterministic rule-based fallbacks when AI is unavailable.
- Do not make live OpenRouter requests while the daily limit is exhausted.
- Never expose the OpenRouter API key to the frontend.
- AI recommendations must not determine verification success or directly modify infrastructure.

## Security

- Keep secrets in ignored `.env` files.
- Commit only environment example files containing placeholders.
- Implement backend authentication, authorization, validation, and centralized error handling.
- Prevent unauthorized status changes, privilege escalation, and verification bypasses.
- Use predefined trusted verification targets to prevent SSRF.
- Never expose credentials in logs, screenshots, documentation, or API responses.
- Preserve existing database records and avoid destructive operations.

## Testing and Verification

- Antigravity is authorized to create, execute, debug, and improve all automated tests.
- Use isolated test databases and deterministic fixtures.
- Never run destructive tests against development or production data.
- Execute relevant linting, integration tests, browser tests, and production builds.
- Independently verify major application workflows.
- Fix reproducible errors before marking features complete.
- Report actual test results and disclose remaining limitations.

## Git and Documentation

- Preserve existing Git branches and uncommitted work.
- Do not perform destructive Git operations without explicit user authorization.
- Use meaningful commits.
- Maintain accurate README, architecture, API, security, testing, and deployment documentation.
- Update `PROJECT_CHECKLIST.md` based only on verified implementation.
- Keep `docs/CODE0_USAGE.md` accurate and preserve all genuine evidence.

## Completion Requirements

- Deliver a fully functional end-to-end MERN application.
- Complete authentication, database integration, change management, revert verification, demo infrastructure, audit history, frontend screens, optional AI features, and testing.
- Ensure the core application works without OpenRouter.
- Verify the application before declaring implementation complete.
- Clearly report completed work, executed commands, test results, remaining limitations, and blockers.

Do not stop at planning when implementation is requested. Proceed with authorized development and verification.
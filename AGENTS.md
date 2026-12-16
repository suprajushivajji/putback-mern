# Contributor Guidance

- Read `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/SECURITY.md`,
  `docs/CODE0_USAGE.md`, and `PROJECT_CHECKLIST.md` before changing application
  behavior.
- Keep the system as a React/Vite client, Express API, and MongoDB/Mongoose
  backend. Do not replace it with Next.js, Firebase, or a hosted backend.
- Preserve the existing architecture documents and `docs/code0-evidence/`.
- Use Code0 for database model review, API development, verification-engine
  implementation, and test execution. Do not report Code0 approval or evidence
  unless it was actually recorded.
- Keep OpenRouter optional and use only the configured `openrouter/free` model.
  Never place its API key in client-side environment variables.
- Keep secrets in ignored `.env` files; commit only empty-value examples.
- Do not add product screens or complete business logic during initialization.
- Prefer focused changes and run only checks authorized for the current phase.

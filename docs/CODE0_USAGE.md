# PutBack Code0 Usage Documentation

## What is CodeZero?

CodeZero is the internal agent platform that manages your development workflow on CodeZero's visual Git client. It handles planning, task tracking, review, verification, and automation — but **it does not explain how CodeZero works internally**. Use `codezero_help` to find where buttons, views, settings, or commands live.

## Using CodeZero for This Project

### 1. Open the Repository

Navigate to: `suprajushivajji/putback-mern`

This session runs in this checkout (uncommitted changes included). The plan `6b228887ad5632a2415f2606` covers docs creation only — no code yet.

### 2. View Work Items

```bash
code0__code0_list_work   # List open work items
```

After approval, a task tree appears under work_id `6b228887ad5632a2415f2606`.

### 3. Create Tasks (Phases)

Each phase becomes one task with subtasks:

| Phase | Title | Subtasks |
|-------|-------|----------|
| 1 | Setup & Auth | Initialize Vite React; Initialize Node/Express + Mongoose; JWT auth middleware; Protected routes; Dashboard page |
| 2 | Change Management | Define Change schema; CRUD routes w/ role checks; Frontend change list/create form |
| 3 | Verification Engine | In-memory state store; HTTP verify endpoint w/ allowlist/timeout; Overdue calc; Verify button UI |
| 4 | Extensions & Audit | Extension request flow; Team lead approval; Manual close; Audit log entries |
| 5 | Polish & Docs | Security middlwares; Zod validation; .env cleanup; Generate all 5 doc files; Baseline Playwright tests |

Start a task:
```bash
code0__code0_task_start --work-id 6b228887ad5632a2415f2606 --task "Initialize Vite React client project"
```

Mark complete:
```bash
code0__code0_task_complete --work-id 6b228887ad5632a2415f2606 --task-task-id <id> --evidence "npm test passes auth unit tests"
```

### 4. Run Verification Commands

These are the ONLY commands you may run after approval:

```bash
npm test                    # Jest unit + integration tests
npm run test:e2e           # Playwright E2E tests
npm run build              # Build frontend (Vite)
```

If any command fails, report the actual output.

### 5. Check Status

```bash
code0__code0_work_status --work-id 6b228887ad5632a2415f2606
```

Shows questions, approvals, and task progress.

### 6. Ask Questions About CodeZero

When you need to know **where** something is inside CodeZero itself (button, view, setting), call:

```
codezero_help  {question}
```

Example: `codezero_help "how do I switch provider?"` → explains via CodeZero UI.

### 7. Automations

Check existing automations:
```bash
agent__automations_status
```

This lists scheduled/runs of CodeZero automations tied to agents.

---

## Quick Reference Commands

| Command | Purpose |
|---------|---------|
| `git_status` | Current branch & uncommitted changes |
| `git_branch` | All branches incl. remote-tracking |
| `read_file path` | Read file content |
| `search pattern path` | Search file contents |
| `code0__find_symbol name` | Locate definition of symbol |
| `code0__find_references symbol` | Find all usages/call sites |
| `code0__call_hierarchy symbol direction` | Trace callers/callees |
| `code0__go_deep topic repo` | Assemble multi-file context pack |
| `code0__code0_start_work goal repos` | Open new work item |
| `code0__plan_submit work_id` | Submit plan for human review |
| `code0__code0_task_start work_id task_id` | Mark task active |
| `code0__code0_task_complete work_id task_id evidence` | Mark task done with evidence |

---

## Where to Build

Per CodeZero rules: **I will not switch branches myself.** When you approve a plan, tell me which branch it targets (`main` by default) and I'll proceed from there using the repository's current state.

For this project, we're working on **`main`** (current HEAD).

---

## Helping You

Need help finding a function, tracing dependencies, or understanding a flow? Just ask — I can use `code0__find_symbol`, `code0__find_references`, `code0__call_hierarchy`, etc., to locate definitions and usage across the organisation.
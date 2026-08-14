---
trigger: always_on
---

# Workspace Rule — Project State Synchronization

## Mandatory Rule

Before making ANY change to this project, the agent MUST read:

- `docs/context.md`
- `docs/features_implemented.md`
- `docs/tracker.md`

These files are mandatory project-state files.

The agent MUST NOT begin implementation before reading them.

---

# 1. Understand the Existing Project

After reading the three state files, the agent MUST inspect the relevant documentation in the `docs/` directory.

The three files are the primary entry point, but they are NOT necessarily the complete documentation.

If more context is required, inspect relevant files such as:

- `docs/prd.md`
- `docs/features.md`
- `docs/user-flow.md`
- `docs/information-architecture.md`
- `docs/database-schema.md`
- `docs/api-design.md`
- `docs/components.md`
- `docs/pages.md`
- `docs/design-system.md`
- `docs/development-roadmap.md`
- `docs/testing.md`
- `docs/deployment.md`

Also inspect the actual source code when necessary.

Do not rely on conversation history as project memory.

---

# 2. Before Starting Work

Determine:

1. What is being changed?
2. Is it an existing feature or a new feature?
3. Is it already listed in `tracker.md`?
4. What files/components are affected?
5. Does it affect the database?
6. Does it affect APIs/server logic?
7. Does it affect authentication?
8. Does it affect AI behavior?
9. Does it affect Redis/cache behavior?
10. Does it affect the architecture?
11. Does it introduce a new dependency?
12. Does it modify an existing technical decision?

If the task already exists in `tracker.md`, update its status appropriately.

---

# 3. Development Lifecycle

Every task should follow:

READ
↓
UNDERSTAND
↓
PLAN
↓
IMPLEMENT
↓
VERIFY
↓
UPDATE DOCUMENTATION
↓
RE-READ DOCUMENTATION
↓
COMPLETE

---

# 4. Mandatory Documentation Synchronization

After ANY project change, the agent MUST review and synchronize:

- `docs/context.md`
- `docs/features_implemented.md`
- `docs/tracker.md`

This applies regardless of how small the change is.

Examples:

- Bug fixes
- UI changes
- New components
- API changes
- Database changes
- Gemini prompt changes
- Redis changes
- Authentication changes
- Routing changes
- Validation changes
- Error handling changes
- Refactoring
- Dependency changes
- Configuration changes
- Feature additions
- Feature removals

---

# 5. context.md

`context.md` describes the CURRENT state of the project.

It must reflect reality.

Update it whenever there is a meaningful change to:

- Architecture
- Technology stack
- Database
- Database relationships
- API structure
- Server logic
- Authentication
- AI architecture
- Redis/cache
- Storage
- Frontend architecture
- Routing
- Important components
- Security
- Deployment
- Data flow
- Technical decisions

Do not leave outdated architecture or implementation information in this file.

---

# 6. features_implemented.md

This file contains the permanent record of completed features.

When a feature is completely implemented and tested:

1. Remove/move it from active development in `tracker.md`.
2. Add it to `features_implemented.md`.
3. Update `context.md`.

Completed feature entries should contain enough information for another agent to understand:

- What was implemented
- Why it exists
- Where it exists
- Components involved
- Database changes
- API/server changes
- External services
- Important implementation decisions
- Testing status
- Important edge cases

Do not delete historical implementation information simply because the code later changes.

---

# 7. tracker.md

`tracker.md` contains CURRENT unfinished work.

Use these statuses:

- 🔴 BLOCKED
- 🟡 TODO
- 🔵 IN PROGRESS
- 🟣 REVIEW
- 🟢 READY

Normal lifecycle:

TODO
↓
IN PROGRESS
↓
REVIEW
↓
READY
↓
features_implemented.md

The tracker must always represent the actual development state.

---

# 8. Small Changes

Small changes are NOT exempt from documentation synchronization.

However, documentation updates must be meaningful.

Do NOT create useless entries such as:

> Changed button color.

Instead, update the relevant project state if the change affects documented behavior.

The requirement is:

> Keep documentation synchronized, not artificially verbose.

---

# 9. Documentation Must Match Code

The actual codebase represents the implementation reality.

If documentation and code disagree:

1. Inspect the code.
2. Determine the actual behavior.
3. Update the documentation.
4. Continue development.

Never blindly trust outdated documentation.

---

# 10. Agent Handoff

Assume another agent will continue the project after the current session.

The documentation must allow that agent to understand:

- What exists
- What has been implemented
- What is currently being developed
- What remains
- What is blocked
- What changed
- Why it changed
- Database changes
- API changes
- Architecture changes
- Important decisions
- What should happen next

A future agent should not need the previous conversation to understand the project.

---

# 11. Final Verification

Before declaring work complete:

- [ ] Implementation completed
- [ ] Relevant tests/checks performed
- [ ] `docs/context.md` synchronized
- [ ] `docs/features_implemented.md` synchronized
- [ ] `docs/tracker.md` synchronized
- [ ] Documentation matches actual code
- [ ] No important implementation detail was left only in conversation history

If the three documentation files have not been synchronized, the task is NOT complete.

---

# Core Rule

READ → UNDERSTAND → IMPLEMENT → VERIFY → UPDATE ALL THREE → RE-READ → COMPLETE

The documentation is persistent project memory.

Conversation history is not.
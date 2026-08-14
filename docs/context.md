# StudioOS — Project Context

> **Purpose:** This file describes the *current* state of the project as of the last documentation sync. It is the authoritative source of truth for any agent picking up this codebase. Update this file whenever architecture, stack, or data flow changes meaningfully.

---

## What StudioOS Is

StudioOS is a **multi-agent AI platform for Bollywood film production operations**. It ingests real-time disruptions on set (equipment failures, actor unavailability, weather, location issues) and runs a pipeline of four specialist agents — Director, Scheduling, Budget, and Risk — to produce a recommended fix for the Producer to approve or reject.

Built for **ReverieHacks ML track**. Deadline: Aug 17. Demo scenario: generator failure causing a 45-60 min delay on a live shooting day.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.3.0 (App Router) |
| Runtime | React 19, TypeScript 5 |
| Database | PostgreSQL via Supabase |
| Realtime | Supabase Realtime (table subscriptions) |
| AI/LLM | Anthropic Claude (via `lib/llm.ts` with fallback logic) |
| Styling | Tailwind CSS v4 |
| Testing | Vitest 4 |
| Package Manager | npm |

---

## Architecture

**Pattern: Synchronous Orchestration + Event-Driven UI (Option B)**

- `POST /api/events` receives a department update, writes to Postgres, and calls `runOrchestration()` synchronously within the same request. No async webhooks, no Edge Functions.
- The frontend subscribes to Supabase Realtime on `agent_runs` and `decisions` tables. As the orchestrator writes each agent's row, the dashboard card appears in real time — no polling.

### Request Flow

```
DepartmentUpdateForm
  → POST /api/events
    → writes department_updates + events rows
    → runOrchestration(eventId)
      → Director Agent   → writes agent_runs row
      → Scheduling Agent → writes agent_runs row
      → Budget Agent     → writes agent_runs row
      → Risk Agent       → writes agent_runs row
      → verifyPipeline() [rule-based, no LLM]
      → evaluateDecision() [rule-based, no LLM]
      → writes decisions row
    → returns { event_id, decision_id, ... }
  → UI reads agent_runs via Supabase Realtime subscription
  → ApprovalCard shows recommendation

Producer → POST /api/decisions/:id/approve → writes approvals row, updates scenes
Producer → GET /api/decisions/:id/alternative → re-runs Scheduling/Budget/Risk on second option
```

---

## File Structure

```
app/
  layout.tsx                       — Root layout, fonts, global styles
  page.tsx                         — Main dashboard (event-driven, all UI state lives here)
  globals.css                      — Global CSS + Tailwind base + custom neumorphic utilities
  api/
    events/route.ts                — POST /api/events (main ingestion endpoint)
    decisions/[id]/approve/route.ts  — POST approve/reject
    decisions/[id]/alternative/route.ts — GET alternative comparison
    decisions/[id]/single-prompt/route.ts — GET single-prompt benchmark comparison

components/
  Header.tsx                       — Top camera viewfinder bar with live timecode ticker & film telemetry
  KPICards.tsx                     — Camera body telemetry gauge row (Delay, Cost, Confidence, Status)
  DepartmentUpdateForm.tsx         — Tactile Shutter Release Deck with 1-click presets & exposure flash trigger
  StudioCanvas.tsx                 — Gridded engine room canvas with Director SVG connector lines & Realtime feed
  AgentCard.tsx                    — Film frame agent cards with viewfinder ticks & spatial hover expansion
  TheBoardInspector.tsx            — Cream paper clipboard with brass clip, 3D page turn (Report ↔ Result), & ink stamps
  AlternativeComparisonModal.tsx   — Dual-sheet side-by-side paper comparison modal
  SinglePromptComparisonModal.tsx  — Benchmarking modal: Naive Single LLM vs. StudioOS Multi-Agent Swarm

lib/
  supabaseClient.ts                — Browser client (used for Realtime in components)
  supabaseAdmin.ts                 — Server-side service role client (used in API routes + orchestrator)
  llm.ts                           — Claude/Groq/Gemini API wrapper with rotator fallback
  orchestrator.ts                  — Main pipeline runner: Director → Scheduling → Budget → Risk → Verify → Decide
  decisionEngine.ts                — Rule-based confidence scorer; determines auto-apply vs. approval routing
  verification.ts                  — Rule-based conflict checker (double-booking, budget ceiling)
  agents/
    director.ts                    — Classification + routing (LLM + routing table)
    scheduling.ts                  — Scene reorder feasibility (LLM + Rule 1, 1a, 6 pure functions)
    budget.ts                      — Cost quantification (LLM + Rule 2, 7 pure functions)
    risk.ts                        — Cascading impact detection (LLM + Rule 5, 6 outputs)
    rules.ts                       — ALL deterministic formulas as pure functions (no LLM, no side effects)

docs/                              — Project documentation (PRD, Architecture, Agents, Rules, Reasoning, Demo Script)
  01-prd.md                        — Product requirements
  02-architecture.md               — System architecture spec
  03-agent-specifications.md       — Agent specifications
  04-rules.md                      — Codified deterministic rules
  05-reasoning-architecture.md     — Reasoning architecture & benchmark writeup
  06-demo-script.md                — Demo video narrative script
  context.md                       — Current project context (this file)
  features_implemented.md          — Permanent record of completed features
  tracker.md                       — Active development tracker
tests/
  orchestrator.test.ts             — End-to-end vitest integration test
  day3.test.ts                     — Day 3 agent test suite
  day4.test.ts                     — Day 4 agent test suite
  day5.test.ts                     — Day 5 alternative flow test suite
  rules.test.ts                    — Pure rules unit test suite
  llm.test.ts                      — LLM rotator unit test suite
```

---

## Database (Supabase / PostgreSQL)

Schema defined in `schema.sql`. Seed data in `seed.sql`.

| Table | Purpose |
|---|---|
| `productions` | Core production record |
| `departments` | Departments within a production |
| `crew_members` | Individual crew with hourly rates (feeds Rule 7) |
| `scenes` | Scene schedule with start/end times and status |
| `department_updates` | Raw disruption events submitted from the form |
| `events` | Normalized event record linking to a department_update |
| `agent_runs` | Per-agent execution log with input/output/reasoning/rule_flags (Realtime-enabled) |
| `decisions` | Final recommendation with cost impact, confidence, auto_apply status |
| `approvals` | Producer approve/reject actions |
| `production_stats` | Seeded `penalty_count_this_week` for Rule 5 (not live-tracked) |

**Realtime enabled on:** `agent_runs`, `decisions`, `events`

---

## Agent Architecture

All four agents follow the same pattern: **LLM for reasoning/context, pure functions for deterministic constraint checks**.

| Agent | LLM Role | Codified Rules (pure functions in `rules.ts`) |
|---|---|---|
| Director | Classify event type + determine agent order | Routing table lookup |
| Scheduling | Reason about scene reorder options | Rule 1 (Buffer), Rule 1a (Grace Period), Rule 6 (Turnaround) |
| Budget | Explain cost implications | Rule 2 (Meal Penalty), Rule 7 (Overtime Tiers) |
| Risk | Identify cascading downstream risks | Rule 5 (Scheduling Risk, seeded stat), reads Rule 6 output from Scheduling |

**Verification Layer** (`verification.ts`): Rule-based only, no LLM. Checks double-booking and budget ceiling.

**Decision Engine** (`decisionEngine.ts`): Rule-based only, no LLM. Confidence score starts at 1.0, deductions applied for violations. Auto-apply threshold: 0.95. Everything below goes to Producer approval.

---

## Key Design Decisions

1. **No auth / no multi-tenancy** — single hardcoded demo production, no login system.
2. **No async webhooks** — synchronous orchestration in API route, event-driven UI via Supabase Realtime.
3. **No shared memory layer** — `agent_runs` table is sufficient cross-agent context for 4-agent scope.
4. **`production_stats.penalty_count_this_week` is seeded** — not live-tracked. Rule 5 reads this static value.
5. **LLM wraps deterministic math** — rules.ts functions produce the numbers; LLM adds reasoning narrative.
6. **Single-Prompt Benchmark Comparison** — proves why multi-agent + rules prevents ₹21,000 in hallucinated cost errors.

---

## Environment Variables Required

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key (browser client)
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server/admin client)
- `ANTHROPIC_API_KEY` — Claude API key (used in `lib/llm.ts`)

---

## Current Development Status

**As of: 2026-08-15**

Days 1–6 work is 100% complete! All core ReverieHacks ML Track requirements are implemented, verified, and documented:
- Single-Prompt Baseline Benchmark endpoint (`/api/decisions/:id/single-prompt`) and UI modal (`SinglePromptComparisonModal.tsx`).
- Reasoning Architecture documentation (`docs/05-reasoning-architecture.md`).
- Judge-ready demo script (`docs/06-demo-script.md`).
- Updated project overview (`README.md`) & MIT open-source license (`LICENSE`).
- All 7 Vitest test suites (29 tests) passing cleanly.

See `docs/tracker.md` for task-level status.

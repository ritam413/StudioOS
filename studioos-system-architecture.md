# StudioOS — System Architecture (Supabase + PostgreSQL + Next.js)

This is your `05-system-architecture.md` + `07-database.md` + `08-api-spec.md` combined into one design pass, before any code. Matches the diagram: `studioos_architecture.png`.

---

## 1. The event-driven architecture decision (read this first)

There are two honest ways to build "event-driven" here, and picking the wrong one is exactly the kind of mistake that costs you Day 5 reliability time. Spelling out the tradeoff:

**Option A — True async event-driven:** Postgres Database Webhooks fire on `INSERT` to `events`, calling a Supabase Edge Function that runs the orchestrator asynchronously. More architecturally "correct," more impressive-sounding.

**Option B — Synchronous orchestration, event-driven UI:** A Next.js API route receives the update, writes to Postgres, and calls the orchestrator function *in the same request* — no webhook, no async handoff. The "event-driven" part lives entirely in how the **frontend** stays live: Supabase Realtime subscribes to table changes and pushes updates to the dashboard the instant a row changes, without polling.

**Recommendation: Option B.** Here's why, tied directly to the Day 3 lesson from your roadmap: Option A adds a network hop and an async failure mode (webhook doesn't fire, Edge Function times out, race condition between webhook and UI read) that you'd be debugging blind on demo day. Option B is boring and reliable — one function call, one request, done — and it's *still genuinely event-driven* where it matters for the demo: the dashboard visibly updates in real time as agents run, because Realtime is pushing Postgres changes to the browser as they're written. You get the visual payoff without the async risk.

If you want to mention Option A in your documentation as a "production-scale extension" (it genuinely would be the right call at real scale, with many concurrent productions), that's a legitimate and honest thing to say — just don't build it for a single-scenario 6-day demo.

---

## 2. Database schema (Postgres via Supabase)

```sql
-- Core production data
productions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date,
  end_date date,
  created_at timestamptz default now()
)

departments (
  id uuid primary key default gen_random_uuid(),
  production_id uuid references productions(id),
  name text not null  -- 'Lighting', 'Camera', etc.
)

crew_members (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references departments(id),
  name text not null,
  hourly_rate numeric not null  -- feeds Rule 7 (Overtime Tiers)
)

scenes (
  id uuid primary key default gen_random_uuid(),
  production_id uuid references productions(id),
  scene_number int not null,
  location text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  status text default 'scheduled'  -- scheduled | in_progress | completed | rescheduled
)

-- Event pipeline
department_updates (
  id uuid primary key default gen_random_uuid(),
  production_id uuid references productions(id),
  department_id uuid references departments(id),
  scene_id uuid references scenes(id),
  update_type text not null,  -- 'equipment_failure' | 'actor_unavailable' | 'weather' | 'location_issue'
  description text,
  delay_minutes int,
  submitted_at timestamptz default now()
)

events (
  id uuid primary key default gen_random_uuid(),
  department_update_id uuid references department_updates(id),
  status text default 'pending',  -- pending | processing | resolved
  created_at timestamptz default now()
)

-- Agent execution log — this table is what Realtime subscribes to
-- for the live agent-card feed on the dashboard
agent_runs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id),
  agent_name text not null,  -- 'director' | 'scheduling' | 'budget' | 'risk'
  input jsonb,
  output jsonb,
  reasoning text,
  rule_flags jsonb,  -- which codified rules fired (e.g. ["turnaround_violation", "grace_period_denied"])
  created_at timestamptz default now()
)

-- Decision + approval
decisions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id),
  recommendation jsonb,  -- the fix: new scene order, cost, etc.
  total_cost_impact numeric,
  confidence numeric,
  auto_applied boolean default false,
  status text default 'pending_approval',  -- pending_approval | approved | rejected | modified | auto_applied
  created_at timestamptz default now()
)

approvals (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid references decisions(id),
  action text,  -- 'approve' | 'reject' | 'modify'
  notes text,
  decided_at timestamptz default now()
)

-- Seeded stat for Rule 5 (Scheduling Risk) — a static demo value, not live-tracked
production_stats (
  id uuid primary key default gen_random_uuid(),
  production_id uuid references productions(id),
  week_number int,
  penalty_count_this_week int default 0  -- seeded for demo, not computed live
)
```

**Why this shape:** every table maps directly to something in your rules doc or your agent framework — nothing speculative, nothing for the parked rules (no multi-week rolling tracking table, since Rule 5 is intentionally seeded, not live). `rule_flags` on `agent_runs` is the one addition worth calling out: it's how your demo visibly shows *which specific rule* fired (e.g., "turnaround_violation") rather than just a paragraph of reasoning — makes the rule system legible on screen, not just in your docs.

---

## 3. API design (Next.js API routes / Server Actions)

```
POST /api/events
  Body: { production_id, department_id, scene_id, update_type, description, delay_minutes }
  Does: writes department_updates + events row, calls orchestrator synchronously,
        returns { event_id, decision } once the full chain completes
  This is your ONE main endpoint — the generator-failure submission hits this.

POST /api/decisions/:id/approve
  Body: { action: 'approve' | 'reject' | 'modify', notes? }
  Does: writes approvals row, updates decisions.status,
        if approved: applies the recommendation to `scenes` (updates scheduled_start etc.)

GET /api/decisions/:id/alternative
  Body/query: { alternative_type: e.g. 'wait_for_repair' }
  Does: re-runs Scheduling/Budget/Risk against a second option (your "Show me an alternative" demo beat),
        writes a second set of agent_runs rows tagged to the same event_id, returns comparison

-- Everything else (event feed, agent cards updating live, KPI numbers) is NOT a polled GET
-- endpoint — it's a direct Supabase client subscription from the frontend. See below.
```

Keeping this to 3 real endpoints is deliberate — this maps to exactly the 3 human actions in your flowchart (submit update, approve/modify, request alternative). Anything more is scope you don't need for one scenario.

---

## 4. Frontend structure (Next.js App Router)

```
app/
  layout.tsx
  page.tsx                      → Dashboard (KPIs, event feed, agent cards, approval card — matches your mockup)
  api/
    events/route.ts             → POST /api/events
    decisions/[id]/approve/route.ts
    decisions/[id]/alternative/route.ts

components/
  KPICards.tsx                  → delay / cost impact / confidence (top row from mockup)
  EventFeedCard.tsx             → incoming department update
  AgentCard.tsx                 → single reusable card, color-coded by agent (director/scheduling/budget/risk)
  ApprovalCard.tsx               → recommendation + approve/modify buttons
  AlternativeComparison.tsx     → side-by-side option A/B view (your strongest demo beat)

lib/
  supabaseClient.ts             → browser client, used for Realtime subscriptions
  supabaseAdmin.ts              → server-side client, used inside API routes
  agents/
    director.ts                 → classification + routing logic
    scheduling.ts                → calls Claude + Rule 1 (Buffer) + Rule 1a (Grace Period) + Rule 6 (Turnaround)
    budget.ts                    → calls Claude + Rule 2 (Meal Penalty) + Rule 7 (Overtime Tiers)
    risk.ts                      → calls Claude + Rule 5 (Scheduling Risk, seeded) + reads Rule 6 output
    rules.ts                     → the deterministic formulas themselves — pure functions, no LLM, directly from your rules doc
  orchestrator.ts                → runs Director → [Scheduling, Budget, Risk] → Verification → Decision Engine, in order
```

**Live dashboard mechanism, concretely:** `page.tsx` opens a Supabase Realtime subscription on `agent_runs` and `decisions` filtered by the current `event_id`. As `orchestrator.ts` writes each agent's row to Postgres (Director first, then Scheduling/Budget/Risk), the subscription fires and the matching `AgentCard` appears on screen — this is what makes the demo look like agents are "thinking" in sequence, without you building any custom websocket logic. Supabase Realtime is doing that for free.

---

## 5. What NOT to build (guardrails, tying back to the 6-day roadmap)

- No auth/multi-tenancy — single hardcoded production, matches ReverieHacks' "WON'T HAVE: Authentication, Multi-Tenant" from your original MoSCoW list.
- No Database Webhooks / async Edge Functions — Option B above, on purpose.
- No generic "shared_memory" table — the 4-agent MVP doesn't need cross-agent memory beyond what's already in `agent_runs`; that's an 8-agent-system idea you correctly cut earlier.
- No `production_stats` live aggregation — it's seeded, per Rule 5's build-lite treatment.

---

## Next: what this unlocks for Day 1

`lib/agents/rules.ts` is a direct code translation of your adapted-rules doc — that file is what you hand Claude Code first, since every other file depends on those functions existing and being correct before the LLM-reasoning layers wrap around them.

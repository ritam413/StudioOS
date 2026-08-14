# StudioOS — System Architecture

## 1. Architecture Decision: Why Option B (read this first)

There are two honest ways to build "event-driven" here, and picking the wrong one is exactly the kind of mistake that costs reliability time on the day before demo. The tradeoff, stated plainly:

**Option A — True async event-driven:** Postgres Database Webhooks fire on `INSERT` to `events`, calling a Supabase Edge Function that runs the orchestrator asynchronously. More architecturally "correct." More impressive-sounding.

**Option B — Synchronous orchestration, event-driven UI:** A Next.js API route receives the update, writes to Postgres, and calls the orchestrator function *in the same request* — no webhook, no async handoff. The "event-driven" part lives entirely in how the **frontend** stays live: Supabase Realtime subscribes to table changes and pushes updates to the dashboard the instant a row changes, without polling.

**This system uses Option B.** Here's why:

Option A adds a network hop and an async failure mode — webhook doesn't fire, Edge Function times out, race condition between webhook and UI read — that you would be debugging blind on demo day. Option B is boring and reliable: one function call, one request, done. It is *still genuinely event-driven* where it matters for the demo: the dashboard visibly updates in real time as agents run, because Supabase Realtime is pushing Postgres row changes to the browser as each agent writes its output. The visual payoff is identical; the async risk is eliminated.

Option A remains the correct call at real production scale with many concurrent productions. That's worth stating in the docs — it's a genuine architectural observation, not a gap.

---

## 2. Database Schema (Postgres via Supabase)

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
  rule_flags jsonb,  -- which codified rules fired, e.g. ["turnaround_violation", "grace_period_denied"]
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
  status text default 'pending_approval'  -- pending_approval | approved | rejected | modified | auto_applied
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

**Why this shape:** every table maps directly to something in the rules doc or the agent framework — nothing speculative, nothing for the parked rules (no multi-week rolling tracking table, since Rule 5 is intentionally seeded, not live). `rule_flags` on `agent_runs` is worth calling out specifically: it's how the demo visibly shows *which specific rule* fired (e.g., `"turnaround_violation"`) rather than just a paragraph of reasoning — makes the rule system legible on screen, not only in the docs.

### What NOT to build (schema guardrails)
- No `shared_memory` table — the 4-agent MVP doesn't need cross-agent memory beyond what's already in `agent_runs`; that's an 8-agent-system idea that was correctly cut.
- No `production_stats` live aggregation — it's seeded, per Rule 5's build-lite treatment.
- No auth/multi-tenancy tables — single hardcoded production for the demo.

---

## 3. API Design (Next.js API Routes / Server Actions)

Three endpoints. This maps to exactly the three human actions in the flowchart: submit update, approve/modify, request alternative. Anything more is scope that doesn't serve the demo scenario.

```
POST /api/events
  Body: { production_id, department_id, scene_id, update_type, description, delay_minutes }
  Does: writes department_updates + events row, calls orchestrator synchronously,
        returns { event_id, decision } once the full agent chain completes
  Note: This is the ONE main endpoint — the generator-failure submission hits this.

POST /api/decisions/:id/approve
  Body: { action: 'approve' | 'reject' | 'modify', notes? }
  Does: writes approvals row, updates decisions.status,
        if approved: applies the recommendation to `scenes` (updates scheduled_start etc.)

GET /api/decisions/:id/alternative
  Query: { alternative_type: e.g. 'wait_for_repair' }
  Does: re-runs Scheduling/Budget/Risk against a second option (the "Show me an alternative"
        demo beat), writes a second set of agent_runs rows tagged to the same event_id,
        returns comparison data for the side-by-side view
```

Everything else — event feed, agent cards updating live, KPI numbers — is **not** a polled GET endpoint. It is a direct Supabase client subscription from the frontend. See §5 below.

---

## 4. Frontend File Structure (Next.js App Router)

```
app/
  layout.tsx
  page.tsx                             → Dashboard: KPIs, event feed, agent cards,
                                         approval card — matches the mockup layout
  api/
    events/
      route.ts                         → POST /api/events
    decisions/
      [id]/
        approve/route.ts               → POST /api/decisions/:id/approve
        alternative/route.ts           → GET /api/decisions/:id/alternative

components/
  KPICards.tsx                         → delay / cost impact / confidence (top row)
  EventFeedCard.tsx                    → incoming department update display
  AgentCard.tsx                        → single reusable card, color-coded by agent
                                         (director / scheduling / budget / risk)
  ApprovalCard.tsx                     → recommendation + approve/modify buttons
  AlternativeComparison.tsx            → side-by-side option A/B view
                                         (the strongest demo beat)

lib/
  supabaseClient.ts                    → browser client, used for Realtime subscriptions
  supabaseAdmin.ts                     → server-side client, used inside API routes
  agents/
    director.ts                        → event classification + routing logic
    scheduling.ts                      → calls Claude + Rule 1 (Buffer) +
                                         Rule 1a (Grace Period) + Rule 6 (Turnaround)
    budget.ts                          → calls Claude + Rule 2 (Meal Penalty) +
                                         Rule 7 (Overtime Tiers)
    risk.ts                            → calls Claude + Rule 5 (Scheduling Risk, seeded) +
                                         reads Rule 6 output from agent_runs
    rules.ts                           → the deterministic formulas — pure functions,
                                         no LLM, directly from the rules doc
  orchestrator.ts                      → runs Director → [Scheduling, Budget, Risk] →
                                         Verification → Decision Engine, in order
```

---

## 5. Live Dashboard Mechanism

`page.tsx` opens a Supabase Realtime subscription on `agent_runs` and `decisions`, filtered by the current `event_id`. As `orchestrator.ts` writes each agent's row to Postgres — Director first, then Scheduling/Budget/Risk — the subscription fires and the matching `AgentCard` appears on screen.

This is what makes the demo look like agents are "thinking" in sequence, without any custom WebSocket logic. Supabase Realtime handles the push from the database to the browser. The frontend developer writes a subscription, not a polling loop or a custom socket server.

```typescript
// Concrete example of the subscription in page.tsx
const channel = supabase
  .channel('agent-runs-feed')
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'agent_runs',
      filter: `event_id=eq.${eventId}`
    },
    (payload) => {
      // append the new AgentCard to the feed
      setAgentRuns((prev) => [...prev, payload.new])
    }
  )
  .subscribe()
```

---

## 6. What NOT to Build

These guardrails tie directly back to the 6-day roadmap scope decisions:

| Don't build | Reason |
|---|---|
| Database Webhooks / async Edge Functions | Option B above — on purpose |
| `shared_memory` table | No cross-agent memory in this system; `agent_runs` is the record |
| `production_stats` live aggregation | Rule 5 is intentionally seeded, not live-tracked |
| Auth / multi-tenancy | Single hardcoded production, per MoSCoW WON'T HAVE |
| Golden-time overtime tier (16+ hr) | Not reachable in a 30-min-delay demo scenario |
| Rule 3 / Rule 4 full implementations | Parked as future scope — see `04-rules.md` |

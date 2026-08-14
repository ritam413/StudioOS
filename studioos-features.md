# StudioOS — Features

Each feature below exists because of a specific gap in the manual process (from `01-prd.md`'s problem statement) — not because it sounded good to add. Build order follows the 6-day roadmap; the day tag tells you when each feature should be done.

---

## Feature 1: Department Update Submission
**Day:** 1

**Why it exists:** Right now, a problem on set becomes a phone call, not a data point. Nothing captures the event in a structured form the system can reason about.

**What it solves:** The very first gap in the manual process — before any agent can help, the event has to exist somewhere other than someone's memory of a phone call.

**How to build:**
- Form fields: `department`, `scene_id`, `update_type` (equipment_failure / actor_unavailable / weather / location_issue), `description`, `delay_minutes`
- Submits to `POST /api/events` (see `02-architecture.md` §3)
- Writes to `department_updates` + `events` tables (see `02-architecture.md` §2)
- No validation logic beyond required fields — this is intentionally the simplest feature in the system

---

## Feature 2: Director Agent (Classification + Routing)
**Day:** 2

**Why it exists:** Someone currently has to decide, from experience, who to call first. That decision is implicit and undocumented — different ADs might route differently.

**What it solves:** Makes the triage decision explicit and consistent, and kicks off the rest of the chain without a human manually looping in each department.

**How to build:**
- Reference `03-agent-specifications.md` → Director Agent section for the routing table (event type → agent order)
- LLM call via Claude, prompt template already defined in the spec
- Output written to `agent_runs` with `agent_name = 'director'`
- No rule-based logic here — this is the one agent that's pure classification, not constraint-checking

---

## Feature 3: Scheduling Agent (Feasibility Check)
**Day:** 3

**Why it exists:** An AD currently has to mentally hold every scene's timing, every actor's turnaround, and the meal deadline simultaneously, under time pressure. That's exactly where the "obvious but wrong" answer (like blindly waiting for a repair) comes from.

**What it solves:** Replaces mental math under pressure with a checked, repeatable calculation of whether today's plan can absorb the delay.

**How to build:**
- Implements Rule 1 (Buffer Between Scenes) and Rule 1a (Grace Period Usage) from `04-rules.md` — **these must be pure functions in `lib/agents/rules.ts`, not left to the LLM to compute**
- LLM wraps the rule output with reasoning/context, doesn't replace the calculation
- Output format: `{feasible, new_scene_order, constraints_violated, reasoning}` — exact schema in `03-agent-specifications.md`
- Test against the worked example in Rule 1 before moving to Feature 4 — if the numbers don't match by hand, don't proceed

---

## Feature 4: Budget Agent (Cost Quantification)
**Day:** 3

**Why it exists:** Nobody currently sees the cost of a delay until payroll, days or weeks later. Decisions get made blind to their actual financial impact.

**What it solves:** Surfaces the real ₹ cost of a delay or fix *before* the decision is made, not after — this is the single clearest "before vs. after" improvement over the manual process.

**How to build:**
- Implements Rule 2 (Meal Penalty Cost) and Rule 7 (Overtime Tiers) from `04-rules.md` — also pure functions in `rules.ts`, same reliability requirement as Feature 3
- Output format: `{line_items[], total_delta, confidence}` — show the math in `reasoning`, don't just output a number (this is your best "traceable math" demo moment)
- Verify against the worked examples in Rules 2 and 7 by hand before moving on

---

## Feature 5: Risk Agent (Cascading Impact Detection)
**Day:** 4

**Why it exists:** Humans under pressure focus on the immediate fire (the generator) and lose track of downstream effects (tomorrow's schedule). This is the specific blind spot your whole demo story is built around.

**What it solves:** Catches the thing a stressed human forgets — not because the AI is smarter, but because it isn't distracted by the immediate crisis.

**How to build:**
- Implements Rule 6 (Turnaround Time) and Rule 5 (Scheduling Risk, seeded stat) from `04-rules.md`
- Rule 6 specifically reads Scheduling Agent's *proposed new wrap time* as input — this agent runs after Scheduling, not independently
- Rule 5 reads the seeded `production_stats.penalty_count_this_week` value — no live tracking, per the build-lite decision
- Output format: `{risks[], overall_risk_score}`
- This is the agent most likely to "catch" something the other two missed — make sure its output visibly references the other agents' outputs in the reasoning, not just standalone analysis

---

## Feature 6: Verification Layer
**Day:** 4

**Why it exists:** AI-generated recommendations can be internally inconsistent (e.g., double-booking an actor) even when each individual agent's logic is correct in isolation.

**What it solves:** Catches conflicts between agent outputs before a human ever sees a bad recommendation — this is what makes the system trustworthy enough to auto-apply low-risk fixes.

**How to build:**
- Rule-based only, no LLM call — this was a deliberate scope decision (see `03-agent-specifications.md` intro)
- Checks: does the new scene order double-book any actor? Does total cost exceed a hardcoded ceiling?
- Lives in `orchestrator.ts`, not a separate agent file — it's a function, not an agent

---

## Feature 7: Decision Engine
**Day:** 4

**Why it exists:** Not every fix needs a human in the loop — routing everything to the Producer defeats the purpose of automation, but auto-applying everything removes necessary oversight.

**What it solves:** Draws the line between "confident enough to just fix it" and "needs a human," instead of an all-or-nothing automation choice.

**How to build:**
- Threshold function: `if total_cost_impact > ₹X OR confidence < Y%: route to approval, else: auto-apply`
- Set X and Y as real numbers before Day 4 — don't leave them as placeholders, since this determines whether your demo scenario auto-applies or goes to approval (you want it to go to approval, since that's your demo beat)
- Rule-based, lives in `orchestrator.ts`

---

## Feature 8: Approval Flow
**Day:** 4

**Why it exists:** The Producer currently makes decisions on partial information relayed secondhand through a chain of phone calls. This feature is where their judgment stays in control, just with better information in front of them.

**What it solves:** Human authority is preserved — StudioOS augments the decision, it doesn't remove the Producer from it.

**How to build:**
- `POST /api/decisions/:id/approve` per `02-architecture.md` §3
- UI: `ApprovalCard.tsx` — shows recommendation, cost, reasoning, confidence, buttons for approve/modify/reject
- On approve: writes `approvals` row, updates `scenes` table with the new schedule

---

## Feature 9: Alternative Comparison ("Show me an alternative")
**Day:** 5

**Why it exists:** This is the direct answer to "why not just use a single prompt" — showing two options side by side, with one's cost bounded and the other's open-ended, is the clearest demonstration that the system reasons about tradeoffs rather than just generating one plausible-sounding answer.

**What it solves:** Makes your strongest argument (structured reasoning beats a single prompt) visible on screen, not just claimed in your documentation.

**How to build:**
- `GET /api/decisions/:id/alternative` per `02-architecture.md` §3
- Re-runs Scheduling/Budget/Risk against a second option (e.g., "wait for repair" instead of "reorder")
- UI: `AlternativeComparison.tsx` — side-by-side cost + reasoning, matches the mockup already built
- This is your highest-priority polish item — protect the time for this over any other feature if Day 5 runs short

---

## Feature 10: Live Dashboard
**Day:** 5

**Why it exists:** A working backend that a judge can't see reasoning happen in real time doesn't demonstrate anything — the whole value of showing agent-by-agent output is lost if it's just a final answer.

**What it solves:** Makes the multi-agent reasoning chain visible and legible, which is what separates this from "we called an API and got an answer."

**How to build:**
- Supabase Realtime subscription on `agent_runs` + `decisions`, filtered by `event_id` — see `02-architecture.md` §1 and §4 for why this is Option B (synchronous backend, event-driven frontend), not async webhooks
- Components: `KPICards.tsx`, `EventFeedCard.tsx`, `AgentCard.tsx` (reusable, color-coded per agent) — layout matches the mockup already built
- No polling — Realtime pushes changes as `orchestrator.ts` writes each row

---

## What's deliberately NOT a feature

- **Crew Welfare Warning / Planning-stage prediction** (parked rules from `04-rules.md`) — no feature built for these; they're documented future scope only
- **Authentication / multi-tenancy** — single hardcoded production, no login
- **Memory/shared state beyond `agent_runs`** — no separate memory layer, per the 4-agent scope decision

If you find yourself building something not on this list, stop and check whether it traces back to a real gap in the problem statement — if it doesn't, it's scope creep, not a feature.

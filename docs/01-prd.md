# StudioOS — Product Requirements Document

## 1. Problem Statement

Film production is a highly interconnected operation where a single operational disruption — equipment failure, actor unavailability, weather, location issues — creates cascading effects across scheduling, budget, and risk exposure simultaneously.

Today, these effects are tracked manually, department by department: an Assistant Director gets a phone call, calls the Producer, who separately checks with Camera, Transport, Catering. Nobody is running the actual math in real time — specifically, nobody is checking meal-penalty windows, turnaround-time violations, or forced-call penalties as the schedule shifts, even though these are the concrete, quantifiable costs that a delay creates. The result is that decisions get made on incomplete information, and costs that were entirely predictable get discovered after the fact, on the payroll sheet, instead of before the decision is made.

The core problem isn't that production is complex. It's that the constraints governing a production day are well-defined and calculable — but nobody is calculating them live enough to inform decisions in the moment.

---

## 2. Solution Overview

StudioOS is a multi-agent coordination system that takes a single operational update and, in seconds, runs it through the same reasoning chain a human production team would run manually over 20+ minutes of phone calls — except grounded in the actual constraint rules that govern a shoot day.

**The chain, concretely:**

1. **Director Agent** receives the update (e.g., "Generator failure, Lighting, 30-min delay, Scene 15") and classifies it — determining which specialist agents need to run and in what order.
2. **Scheduling Agent** checks whether today's order can absorb the delay, applying real constraints: turnaround-time minimums between an actor's wrap and next call, the six-hour meal-break window, and whether a cover set is available to shoot instead.
3. **Budget Agent** quantifies the cost of the delay or the proposed fix using actual production payroll logic — escalating meal-penalty tiers, overtime multiplier tiers, grace-period buffers — instead of a flat guess.
4. **Risk Agent** looks one step further: does this fix create a knock-on problem tomorrow (an actor's next-day availability)? Does a schedule change on paper still secretly violate a turnaround or meal-window rule the Scheduling Agent didn't catch?

A rule-based **Verification layer** then checks the combined output for internal conflicts (double-bookings, budget-ceiling breaches). A **Decision Engine** — not another AI call, just a rule — decides whether the fix is low-risk enough to auto-apply or needs to be routed to the Producer for approval, with the full reasoning and cost attached.

**What makes this different from prompting an LLM once:** a single prompt can't hold four different, sometimes conflicting, constraint systems (scheduling law, payroll formulas, cascading availability, budget ceiling) in tension and reconcile them. That reconciliation *is* the product. StudioOS doesn't replace the Producer's judgment; it removes the 20 minutes of manual math between "something went wrong" and "here's what it costs and here's the fix."

---

## 3. Personas

### Producer
The decision-maker and financial authority. Receives a fully-reasoned recommendation with attached cost impact after the agents have run. Their job is to approve, reject, or modify — on complete information, not on a partially assembled picture from phone calls. They should not need to ask follow-up questions to make a call.

### Assistant Director (AD)
The operational executor and first responder on set. They observe the disruption, know the schedule, and are the ones currently making manual calls across departments to assess impact. In StudioOS, they (or a Department Lead acting on their behalf) submit the structured update that triggers the agent chain. The AD also receives the final approved plan and executes it.

### Department Lead
The person closest to the problem — e.g., Head of Lighting when a generator fails. They submit the operational update: event type, affected scene, delay estimate. This is the entry point to the system. Their input must be structured enough (event type, scene ID, delay in minutes) to classify correctly, but no more complex than filling out a brief incident form.

---

## 4. Goals

### Business Goals
- Reduce the time from "disruption detected" to "decision made with full cost information" from 20+ minutes to under 60 seconds.
- Surface costs that are currently discovered after the fact (meal penalties, turnaround violations, overtime tiers) before the decision is made, not on the payroll sheet.
- Demonstrate that structured multi-agent reasoning over domain rules outperforms a single LLM prompt for constraint-heavy operational problems.

### Technical Goals
- Four agents run in a defined, reproducible order on every event — the same input always produces the same numerical outputs.
- All financial formulas (meal penalties, overtime tiers, grace periods) live in deterministic code, not in the LLM prompt. The LLM reasons about context and trade-offs; it does not do arithmetic.
- A live dashboard updates as each agent writes its output to the database — no polling, no manual refresh, no demo fragility.
- The system handles the full generator-failure demo scenario end-to-end: Department Lead submits → agents run → Producer approves → schedule updates.

---

## 5. Scope Decision: Why 4 Agents, Not 8

The original design enumerated up to 8 agents. The 4-agent architecture is not a shortcut — it is a deliberate design argument: **LLM reasoning only where judgment is genuinely required.**

The cut works as follows:

| Original concept | Final status | Reason |
|---|---|---|
| Director Agent | **LLM agent — kept** | Event classification and routing requires contextual judgment across event types; cannot be a simple lookup in a real scenario |
| Scheduling Agent | **LLM agent — kept** | Scene reordering and cover-set selection involves trade-offs a pure rule cannot resolve; LLM wraps deterministic constraint checks |
| Budget Agent | **LLM agent — kept** | Cost contextualization and explanation requires language; arithmetic formulas are hardcoded beneath the LLM layer |
| Risk Agent | **LLM agent — kept** | Identifying cascading, cross-day implications (actor availability chains, compounding violations) is the judgment problem this system was built around |
| Verification layer | **Rule-based code — not an agent** | Double-booking and budget-ceiling checks are binary comparisons, not reasoning tasks; an LLM call here adds latency and failure modes with no added value |
| Decision Engine | **Rule-based code — not an agent** | The auto-apply vs. route-to-approval threshold is a confidence check against a number; deterministic by design |
| Memory / coordination layer | **Eliminated — not built** | Agent state lives entirely in the `agent_runs` table; there is no cross-agent shared memory, no additional coordination layer |
| Approval Engine | **UI interaction — not an agent** | Approval is a human action against a rendered recommendation, not an AI task |

The principle behind the cut: anywhere a rule is sufficient, a rule is better — more reliable, cheaper, and faster than an LLM call. The four remaining agents are the four places where context, trade-offs, and domain knowledge are genuinely required.

---

## 6. User Flow

```
Department Lead
  │
  ├─ Observes disruption (e.g., generator failure, 30-min delay)
  │
  └─ Submits structured update via dashboard
       └─ POST /api/events
            { event_type: "equipment_failure", scene_id: 15, delay_minutes: 30 }
            │
            ▼
       Director Agent
            │  Classifies event, routes to: [Scheduling, Budget, Risk]
            ▼
       Scheduling Agent ──────────────────── runs in parallel ──────────────────
       Budget Agent                                                              │
       Risk Agent ────────────────────────────────────────────────────────────┘
            │
            ▼
       Verification Layer (rule-based)
            │  Checks: double-booking, budget ceiling
            ▼
       Decision Engine (rule-based)
            │  confidence ≥ threshold → auto-apply
            │  confidence < threshold → route to Producer
            ▼
       Producer sees recommendation card on dashboard
            │  { fix, cost_impact, reasoning, rule_flags }
            │
       Producer clicks: Approve / Reject / Modify
            │
            ▼
       Schedule updates in database
       Dashboard reflects new plan in real time (Supabase Realtime)
```

Each step from Department Lead submission to Producer approval card appearing on screen completes in seconds. The Producer's decision is the only human-in-the-loop gate.

---

## 7. Demo Scenario (Generator Failure)

The single scenario this system is built and tested against:

- **Production:** single-location shoot, Day 4 of 6.
- **Event:** Generator failure reported by Head of Lighting at 11:45 AM.
- **Affected:** Lighting department, 8 crew members, Scene 15 (65-minute interior scene).
- **Call time:** 7:00 AM → meal deadline: 1:00 PM (6-hour window).
- **Problem:** Scene 15 is scheduled 12:15–1:20 PM — it crosses the meal deadline by 20 minutes, and a 30-min delay would push today's wrap from 7:00 PM to 7:30 PM, creating a forced-call violation against tomorrow's 7:00 AM call time.
- **Currency:** ₹ throughout.
- **Options presented:** (A) Reorder scenes, shoot Scene 15 from 11:55 AM to avoid the meal deadline; (B) Wait for generator repair.

This scenario is the single demo path. All rules, all agent outputs, and all numerical examples in this documentation are calibrated to it.

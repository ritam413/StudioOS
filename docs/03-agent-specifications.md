# StudioOS — Agent Specifications

> **Memory design note:** This system has no shared memory layer. Agents do not share state at runtime. All agent state — inputs, outputs, reasoning, and which rules fired — lives entirely in the `agent_runs` table. If an agent needs to reference another agent's output (e.g., Risk Agent reading Scheduling Agent's proposed wrap time), it reads from `agent_runs` for the current `event_id`, not from a shared memory object.

---

## Orchestration Order

```
Director Agent
    │
    ├──→ Scheduling Agent  ─┐
    ├──→ Budget Agent        ├── run in sequence (Director's output feeds each)
    └──→ Risk Agent         ─┘   Risk Agent may read Scheduling Agent's output
                                  from agent_runs before completing
    │
    ▼
Verification Layer  (rule-based, not LLM — see §6)
    │
    ▼
Decision Engine     (rule-based, not LLM — see §7)
    │
    ▼
decisions table → Approval UI
```

Scheduling, Budget, and Risk run after Director and each write their own `agent_runs` row. Risk Agent is the last specialist to run because it may reference Scheduling Agent's proposed wrap time when evaluating turnaround violations.

---

## Agent 1: Director Agent

### Purpose
Event triage. Receives the raw department update, classifies the event type, and determines the ordered list of specialist agents to invoke. This is the only agent whose output is routing logic, not domain analysis.

The Director Agent uses LLM reasoning because event classification in a real production can be ambiguous — an "actor unavailable" event might be medical, contractual, or safety-related, each with different routing implications. A lookup table cannot handle that ambiguity. The Director Agent can.

### Input Schema
```typescript
{
  event_id: string,
  update_type: 'equipment_failure' | 'actor_unavailable' | 'weather' | 'location_issue',
  description: string,          // free text from Department Lead
  department_id: string,
  scene_id: string,
  delay_minutes: number
}
```

### Output Schema
```typescript
{
  classification: string,       // normalized event type, may differ from raw update_type
  severity: 'low' | 'medium' | 'high',
  agents_to_run: string[],      // ordered list: ['scheduling', 'budget', 'risk']
  routing_notes: string         // brief reasoning visible on AgentCard
}
```

### Routing Table (primary cases)

| Event type | Agents invoked | Notes |
|---|---|---|
| `equipment_failure` | Scheduling, Budget, Risk | All three — delay creates schedule, cost, and next-day impacts |
| `actor_unavailable` | Scheduling, Risk | Budget only if non-SAG/union penalty applies; Risk for availability chain |
| `weather` | Scheduling, Risk | Interior cover sets are a scheduling decision; weather-day costs vary by contract |
| `location_issue` | Scheduling, Budget | Risk only if crew turnaround is affected by relocation time |

### Antigravity Prompt Template
```
You are the Director Agent for a film production coordination system.

You will receive a department update. Your job is to:
1. Classify the event type (may differ from the raw update_type if the description clarifies it)
2. Assess severity based on delay_minutes and the departments affected
3. Output the ordered list of specialist agents to run
4. Write a one-sentence routing note explaining your classification

Event data:
<event>
{{event_json}}
</event>

Production context:
- Call time: {{call_time}}
- Meal deadline: {{meal_deadline}} (call_time + 6 hours)
- Today's scene schedule: {{scene_list}}

Return valid JSON matching the output schema. Do not include additional commentary outside the JSON.
```

### Rules referenced
None — Director Agent does not invoke domain rules directly. Routing logic is classification-based.

---

## Agent 2: Scheduling Agent

### Purpose
Determines whether the current scene order can absorb the delay, and if not, proposes a reorder. Applies three hard constraints as deterministic code checks — the LLM reasons about *which* reorder is best; the rule functions verify whether that reorder is *valid*.

### Input Schema
```typescript
{
  event_id: string,
  director_output: DirectorAgentOutput,
  scene_schedule: Scene[],          // full day's scene list with times
  delay_minutes: number,
  call_time: string,                // ISO timestamp
  meal_deadline: string,            // ISO timestamp (call_time + 6h)
  grace_period_used_today: boolean
}
```

### Output Schema
```typescript
{
  proposed_scene_order: Scene[],    // reordered list with new start/end times
  cover_set_available: boolean,
  meal_deadline_respected: boolean,
  grace_period_approved: boolean,
  grace_period_minutes_used: number,
  new_wrap_time: string,            // ISO timestamp — feeds Rule 6 in Risk Agent
  rule_flags: string[],             // e.g. ['grace_period_denied', 'meal_deadline_at_risk']
  reasoning: string
}
```

### Rules Called

| Rule | When it fires |
|---|---|
| **Rule 1** — Buffer Between Scenes | Every time Scheduling Agent proposes a new scene order; checks whether projected scene end crosses meal deadline |
| **Rule 1a** — Grace Period Usage | When a scene is projected to cross the meal deadline by ≤12 minutes AND a valid Tier 1/2/3 reason is given AND grace period not yet used today |
| **Rule 6** — Turnaround Time | Output only (Scheduling Agent writes `new_wrap_time`); the turnaround check itself runs in Risk Agent |

Full rule formulas: see `04-rules.md` §Rule 1, §Rule 1a, §Rule 6.

### Antigravity Prompt Template
```
You are the Scheduling Agent for a film production coordination system.

A disruption has occurred. Your job is to propose a valid scene reorder for the rest of today.

Hard constraints — these are enforced by code before and after your response:
- Meal deadline: {{meal_deadline}}. No scene may be projected to end after this unless a grace period is approved (max 12 minutes, once per deadline, with a valid reason).
- Turnaround minimum: 12 hours between today's wrap and tomorrow's call. (You don't enforce this — the Risk Agent does — but don't propose a wrap time that obviously violates it.)
- A cover set is available if: {{cover_set_description}}

Disruption: {{director_output.routing_notes}}
Delay: {{delay_minutes}} minutes
Affected scene: {{affected_scene}}
Current schedule: {{scene_schedule_json}}

Propose a reordered scene list. Explain your reasoning briefly. Flag any constraints that are near their limit.

Return valid JSON matching the output schema.
```

---

## Agent 3: Budget Agent

### Purpose
Quantifies the full cost impact of the delay and the proposed fix. The LLM provides context and explanation; all arithmetic runs through deterministic functions in `lib/agents/rules.ts`. The Budget Agent must produce the same numbers on every run for the same input.

### Input Schema
```typescript
{
  event_id: string,
  director_output: DirectorAgentOutput,
  scheduling_output: SchedulingAgentOutput,
  affected_crew_count: number,          // scoped to the delayed department
  hourly_rate: number,                  // per crew member
  delay_minutes: number,
  meal_deadline_missed: boolean,
  grace_period_approved: boolean,
  hours_worked_today: number            // pre-delay planned hours
}
```

### Output Schema
```typescript
{
  meal_penalty_cost: number,            // Rule 2 output, ₹
  overtime_cost: number,                // Rule 7 output, ₹
  total_cost_impact: number,            // meal_penalty_cost + overtime_cost
  cost_breakdown: {
    meal_penalty_per_person: number,
    penalty_tier: number,
    overtime_breakdown: {
      straight_hours: number,
      time_and_half_hours: number,
      double_time_hours: number
    }
  },
  rule_flags: string[],                 // e.g. ['meal_penalty_tier_1', 'double_time_triggered']
  reasoning: string                     // LLM explanation of the cost story
}
```

### Rules Called

| Rule | When it fires |
|---|---|
| **Rule 2** — Meal Penalty Cost Accumulation | When `meal_deadline_missed = true` AND `grace_period_approved = false`; scoped to `affected_crew_count`, not total production |
| **Rule 7** — Overtime Tiers | When the delay extends `hours_worked_today` past 8, 12, or 16 hours; tiered multipliers applied in code, not prompted |

Full rule formulas: see `04-rules.md` §Rule 2, §Rule 7.

### Antigravity Prompt Template
```
You are the Budget Agent for a film production coordination system.

The financial formulas for this scenario have already been computed by the rules engine:
<rules_output>
{{rules_output_json}}
</rules_output>

Your job is to:
1. Verify the numbers look coherent (flag anything that seems wrong)
2. Write a clear, plain-language explanation of what these costs mean in context
3. Identify the single largest cost driver
4. Note whether the proposed fix (reorder) reduces cost versus the alternative (waiting)

Affected department: {{department_name}}, {{affected_crew_count}} crew members
Hourly rate: ₹{{hourly_rate}}/person
Delay: {{delay_minutes}} minutes
Meal deadline missed: {{meal_deadline_missed}}
Grace period approved: {{grace_period_approved}}

Do not recalculate. The numbers in rules_output are authoritative.
Return valid JSON matching the output schema.
```

---

## Agent 4: Risk Agent

### Purpose
Identifies cascading and next-day impacts that the Scheduling and Budget Agents' same-event analysis doesn't catch. This is the agent designed around the core insight from the original problem framing: a schedule change that looks valid in isolation can silently create a forced-call violation for tomorrow, or compound a meal-penalty pattern into a scheduling-risk flag.

### Input Schema
```typescript
{
  event_id: string,
  director_output: DirectorAgentOutput,
  scheduling_output: SchedulingAgentOutput,  // read from agent_runs for this event_id
  tomorrows_scheduled_call_time: string,     // ISO timestamp
  penalty_count_this_week: number,           // seeded from production_stats — not live-tracked
  meal_deadline_missed: boolean
}
```

### Output Schema
```typescript
{
  turnaround_violation: boolean,
  turnaround_shortfall_hours: number,       // 0 if no violation
  forced_call_recommendation: string,       // e.g. "push tomorrow's call to 7:30 AM"
  scheduling_risk_level: 'healthy' | 'warning' | 'high',
  scheduling_risk_reason: string,
  actor_availability_flags: string[],       // any next-day actor availability conflicts identified
  rule_flags: string[],                     // e.g. ['forced_call_violation', 'scheduling_risk_high']
  reasoning: string
}
```

### Rules Called

| Rule | When it fires |
|---|---|
| **Rule 6** — Turnaround Time | Fires on every run; checks `scheduling_output.new_wrap_time` against `tomorrows_scheduled_call_time`; if turnaround < 12 hours, flags forced-call violation and recommends call-time adjustment |
| **Rule 5** — Meal Penalties Indicate Scheduling Risk | Fires when `meal_deadline_missed = true`; reads `penalty_count_this_week` (seeded), adds today's event if applicable, outputs risk tier |

Full rule formulas: see `04-rules.md` §Rule 5, §Rule 6.

### Antigravity Prompt Template
```
You are the Risk Agent for a film production coordination system.

Your job is to identify risks the Scheduling and Budget Agents didn't catch — specifically:
1. Does the proposed schedule change create a forced-call violation tomorrow?
2. Does today's pattern (combined with the weekly penalty count) indicate a systematic scheduling risk?
3. Are there actor availability conflicts the proposed reorder creates for tomorrow?

Scheduling Agent's proposed wrap time: {{new_wrap_time}}
Tomorrow's scheduled call time: {{tomorrows_call_time}}
Penalty count this week (seeded): {{penalty_count_this_week}}
Meal deadline missed today: {{meal_deadline_missed}}

Rules engine output:
<rules_output>
{{risk_rules_output_json}}
</rules_output>

The turnaround violation check and scheduling risk tier have already been computed.
Your job is to reason about the *implications* — what should the Producer know?
What's the recommended action to prevent the next-day problem?

Return valid JSON matching the output schema.
```

---

## 5. Verification Layer (Rule-Based, Non-LLM)

The Verification layer runs after all three specialist agents complete. It is deterministic code, not an LLM call. It checks the combined outputs for internal consistency.

**Checks performed:**

```typescript
function verify(schedulingOutput, budgetOutput, riskOutput, productionConstraints): VerificationResult {

  const conflicts: string[] = []

  // 1. Double-booking check
  // Ensure no crew member or actor appears in two scenes at the same time
  // in the proposed reorder
  const proposedSchedule = schedulingOutput.proposed_scene_order
  if (hasDoubleBooking(proposedSchedule)) {
    conflicts.push('double_booking_detected')
  }

  // 2. Budget ceiling check
  if (budgetOutput.total_cost_impact > productionConstraints.daily_budget_ceiling) {
    conflicts.push('budget_ceiling_exceeded')
  }

  // 3. Forced-call violation blocking check
  // If Risk Agent flagged a turnaround violation AND no call-time adjustment
  // is part of the recommendation, flag it
  if (riskOutput.turnaround_violation && !recommendationIncludesCallTimeAdjustment(schedulingOutput)) {
    conflicts.push('forced_call_unresolved')
  }

  return {
    passed: conflicts.length === 0,
    conflicts,
    blocks_auto_apply: conflicts.length > 0
  }
}
```

If `verification.passed = false`, the Decision Engine always routes to the Producer — auto-apply is blocked regardless of confidence score.

---

## 6. Decision Engine (Rule-Based, Non-LLM)

The Decision Engine runs after Verification passes. It applies a confidence threshold to decide whether the recommendation can be auto-applied or must be routed for approval.

```typescript
function decisionEngine(
  budgetOutput: BudgetAgentOutput,
  riskOutput: RiskAgentOutput,
  verificationResult: VerificationResult
): DecisionResult {

  // Confidence scoring
  let confidence = 1.0

  if (riskOutput.turnaround_violation)       confidence -= 0.3
  if (riskOutput.scheduling_risk_level === 'high') confidence -= 0.2
  if (riskOutput.scheduling_risk_level === 'warning') confidence -= 0.1
  if (budgetOutput.total_cost_impact > 25000) confidence -= 0.2  // ₹ threshold
  if (!verificationResult.passed)            confidence = 0  // always route to approval

  const AUTO_APPLY_THRESHOLD = 0.8

  return {
    confidence,
    auto_apply: confidence >= AUTO_APPLY_THRESHOLD,
    route_to_approval: confidence < AUTO_APPLY_THRESHOLD,
    reason: buildDecisionReason(confidence, riskOutput, budgetOutput)
  }
}
```

**Threshold rationale:** 0.8 means the recommendation auto-applies only when no turnaround violation, no high scheduling risk, and the cost impact is under ₹25,000. For the generator-failure demo scenario, the forced-call flag from Risk Agent drops confidence below threshold — the recommendation routes to the Producer. This is the intended demo path.

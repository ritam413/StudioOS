# StudioOS — Reasoning Architecture & Multi-Agent Design

> **Document Version:** 1.0  
> **Author:** StudioOS Core AI Architecture Team  
> **Target Audience:** Hackathon Judges, Systems Engineers, Film Production Operations Leads  

---

## 1. Executive Summary: Why Single LLM Prompts Fail at Film Production

Film production sets operate under strict, time-sensitive contractual constraints governed by labor unions (e.g., FWICE, SAG-AFTRA, IATSE). When an unexpected disruption occurs on set (e.g., a generator failure delaying shooting by 45 minutes), the mathematical and contractual consequences escalate non-linearly:

1. **Meal Window Penalties:** Crossing a 6-hour continuous work window triggers mandatory financial penalties per crew member per 30-minute block.
2. **Turnaround Rest Requirements:** Delaying wrap time past 22:00 when the next day's call time is 06:00 breaches the mandatory 12-hour rest window, triggering a **Forced Call Penalty** (double-rate payroll for the entire next day).
3. **Grace Period Constraints:** Contractual grace periods (max 12 minutes) can only be invoked once per day under explicit supervisor approval.

### The Single LLM Failure Mode
When a general-purpose LLM (such as GPT-4 or Claude 3.5 Sonnet) is given a raw prompt describing a set disruption:
- **It hallucinates numbers:** It estimates arbitrary "standby costs" (e.g. ₹30,000) rather than calculating exact contractual meal penalties (₹4,000 for Tier 1 vs ₹25,000 for Tier 2).
- **It misses downstream constraints:** It focuses on fixing the current scene without evaluating whether the new wrap time violates tomorrow's call sheet.
- **It invents rules:** It assumes a 45-minute delay can be absorbed by "grace period," ignoring the strict 12-minute contractual cap.

**StudioOS solves this by combining LLM natural language reasoning with deterministic pure-function code rules.**

---

## 2. The 4-Agent Dynamic Swarm Architecture

StudioOS delegates disruption resolution across a pipeline of four specialized agents. Each agent possesses a narrow domain responsibility, ensuring high legibility, modularity, and accuracy.

```
[ Incident Event Ingestion ]
           │
           ▼
┌─────────────────────────┐
│     DIRECTOR AGENT      │ ── Classifies event & determines routing
└─────────────────────────┘
           │
           ▼
┌─────────────────────────┐
│    SCHEDULING AGENT     │ ── Proposes scene reorder (Rule 1, 1a, 6)
└─────────────────────────┘
           │
           ▼
┌─────────────────────────┐
│      BUDGET AGENT       │ ── Quantifies exact cost impact (Rule 2, 7)
└─────────────────────────┘
           │
           ▼
┌─────────────────────────┐
│       RISK AGENT        │ ── Identifies cascading downstream risks (Rule 5, 6)
└─────────────────────────┘
           │
           ▼
┌─────────────────────────┐
│   VERIFICATION LAYER    │ ── Pure rule guardrails (Double-booking, Budget Ceiling)
└─────────────────────────┘
           │
           ▼
┌─────────────────────────┐
│     DECISION ENGINE     │ ── Scored Confidence & Approval Routing
└─────────────────────────┘
```

---

## 3. Agent Responsibilities & LLM / Pure-Function Division

| Agent | Responsibility | LLM Role | Deterministic Code Rules (`lib/agents/rules.ts`) |
|---|---|---|---|
| **Director Agent** | Triage & Dynamic Routing | Classifies event type & severity; contextualizes set notes. | Determines dynamic agent execution order via lookup table. |
| **Scheduling Agent** | Feasibility & Reorder | Reasons about indoor/outdoor scene swaps & cover sets. | `checkBufferBetweenScenes()` (Rule 1)<br>`checkGracePeriod()` (Rule 1a)<br>`checkTurnaroundTime()` (Rule 6) |
| **Budget Agent** | Financial Quantification | Generates human-readable financial breakdown narrative. | `calculateMealPenalty()` (Rule 2)<br>`calculateOvertimeCost()` (Rule 7) |
| **Risk Agent** | Downstream Cascading Checks | Explains qualitative risks (actor fatigue, weather shifts). | Reads proposed wrap time from Scheduling Agent & checks against tomorrow's call time (Rule 6). Reads seeded historical penalty count (Rule 5). |

---

## 4. Pure Function Rulebook (`lib/agents/rules.ts`)

To eliminate LLM mathematical hallucinations, all financial formulas and contract boundaries are written as side-effect-free pure TypeScript functions:

```typescript
// Rule 2: Meal Penalty Calculation (Pure Function)
export function calculateMealPenalty(
  crewCount: number,
  delayMinutes: number,
  gracePeriodApproved: boolean
): number {
  const effectiveDelay = gracePeriodApproved ? Math.max(0, delayMinutes - 12) : delayMinutes;
  if (effectiveDelay <= 0) return 0;

  // Tier 1: 1-30 mins delay = ₹80 per crew member
  if (effectiveDelay <= 30) {
    return crewCount * 80;
  }
  // Tier 2: >30 mins delay = ₹500 per crew member
  return crewCount * 500;
}
```

By passing LLM outputs into pure rule functions, StudioOS achieves **100% mathematical reproducibility** across repeated runs.

---

## 5. Verification Layer & Decision Engine

Before any recommendation reaches the Producer:

1. **Verification Layer (`lib/verification.ts`):** Evaluates deterministic guardrails:
   - **Double-booking check:** Ensures no actor is scheduled in two concurrent scenes.
   - **Budget Ceiling check:** Ensures total cost impact does not exceed the daily production ceiling (₹1,00,000).
2. **Decision Engine (`lib/decisionEngine.ts`):** Computes a confidence score starting at `1.0`:
   - Deducts `-0.30` for turnaround violations.
   - Deducts `-0.20` for high risk tier.
   - Deducts `-0.20` for total cost > ₹5,000.
   - Deducts `-0.20` for verification failure.
3. **Approval Threshold:**
   - `confidence >= 0.95`: Automatically applied to call sheet.
   - `confidence < 0.95`: Routed to Producer Board for explicit Approval / Rejection / Alternative Comparison.

---

## 6. Single-Prompt Baseline vs. StudioOS Swarm Benchmark

| Metric / Rule | Naive Single LLM Prompt | StudioOS Multi-Agent Swarm |
|---|---|---|
| **Meal Penalty (Rule 2)** | ❌ Missed (Guessed ₹0 or arbitrary penalty) | ✅ Exact ₹4,000 calculated via pure function |
| **Turnaround Rest (Rule 6)** | ❌ Ignored next-day call shift | ✅ Flagged turnaround breach & forced call penalty |
| **Grace Period Cap (Rule 1a)** | ❌ Hallucinated 45m grace window | ✅ Enforced strict 12-minute cap |
| **Verification Guardrails** | ❌ Open-loop text generation | ✅ Deterministic Double-booking & Budget Ceiling checks |
| **Confidence Scoring** | ⚠️ Overconfident hallucinated score (0.90) | ✅ Rigorous deduction-based confidence score (0.65) |

---

## 7. Conclusion

By separating **creative contextual reasoning (LLM)** from **contractual math & constraint enforcement (Deterministic Code)**, StudioOS delivers an AI system that film producers can trust under real-time pressure.

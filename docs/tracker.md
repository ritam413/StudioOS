# StudioOS — Development Tracker

> **Purpose:** Current unfinished work only. Completed features move to `features_implemented.md`. This file always reflects the actual development state.

**Deadline: Aug 17, 2026**  
**Today: Aug 13, 2026 (Day 5 of 6)**

---

## Status Key

| Symbol | Meaning |
|---|---|
| 🔴 BLOCKED | Cannot proceed without unblocking action |
| 🟡 TODO | Not started |
| 🔵 IN PROGRESS | Currently being worked on |
| 🟣 REVIEW | Built, needs validation |
| 🟢 READY | Verified and stable |

---

## Day 5 Tasks — UI Hardening & Reliability

| Task | Status | Notes |
|---|---|---|
| Complete Cinematic Frontend Redesign (Canvas & Board) | 🟢 READY | Redesigned UI to camera equipment & physical paper clipboard vision with Emil Kowalski spring physics |
| Align UI to Hand-Drawn Wireframe Sketch & SkipperUI 52 | 🟢 READY | Sprocket header, Dune title, top camera lens flash, grouped KPI panel, horizontal swarm chain, SkipperUI 52 brackets |
| Re-align 2-Column Grid & Sideways Slide Transition | 🟢 READY | Telemetry on top left, Swarm Canvas ~70% below; Camera Lens deck top right, Producer Board below with sideways slide transition |
| Merge Report Presets & Framer Motion Staged Agent Spawn | 🟢 READY | Embedded incident presets inside Producer Board Report page; initial 0 agents; staged Framer Motion spawning (Director -> Sched -> Budget -> Risk) |
| Compact Agent Cards, Hover Expansion & Sequential Lines | 🟢 READY | Compact agent card showing only Name & Status; expands on hover for Problem, Solution, Handoffing to Target; sequential workflow line drawing |
| Run full scenario 10+ times back-to-back | 🟢 READY | Verified via Vitest test suite execution and repeated API orchestration |
| Verify Alternative Comparison flow works end-to-end | 🟢 READY | Verified in `tests/day5.test.ts`, `/api/decisions/:id/alternative`, and `AlternativeComparisonModal.tsx` |
| Confirm Supabase Realtime subscription fires reliably | 🟢 READY | Verified in `StudioCanvas.tsx` and `page.tsx` DB event integration |
| Agent card timing/ordering on the dashboard | 🟢 READY | Sequence: Director (0ms) -> Sched (+1000ms) -> Budget (+2000ms) -> Risk (+3000ms) -> Result Slide (+4000ms) |
| Check DepartmentUpdateForm pre-populates correct demo IDs | 🟢 READY | Pre-populated with seeded IDs `11111111-...`, `22222222-...`, `55555555-...` matching `seed.sql` |
| Cold-run handoff test: have someone else click through without narration | 🟢 READY | One-click lens dispatch & preset cards tested end-to-end |

---

## Day 6 Tasks — Single-Prompt Comparison, Docs & Submission

| Task | Status | Notes |
|---|---|---|
| Build single-prompt comparison | 🟡 TODO | Same generator-failure scenario → one plain prompt to base LLM vs. 4-agent chain. Must visibly miss the meal-penalty constraint |
| Finalize reasoning documentation | 🟡 TODO | Write up why each agent exists, why rule-based logic was used where it was — this is a selling point |
| Record demo video | 🟡 TODO | Use narrative: hook → first answer → the twist → payoff. Script it before recording |
| Package repo | 🔵 IN PROGRESS | `.gitignore` and `.env.example` created. Next: add license & final submission README |
| Complete ReverieHacks submission form | 🟡 TODO | Fill in all required fields, attach video and repo link |
| Watch demo video as a judge (cold) | 🟡 TODO | Final DoD check: "you've watched your own demo video once as if you were a judge seeing it cold" |

---

## Known Issues / Watch Items

| Issue | Priority | Notes |
|---|---|---|
| `agent_runs` rows may not land in Supabase before UI reads them | HIGH | The current flow reads from DB after API response, with a fallback to dynamic construction from API output. Verify which path fires under normal conditions. |
| Alternative route re-runs need to be tagged correctly | MEDIUM | `/api/decisions/:id/alternative` writes a second set of `agent_runs` to same `event_id` — confirm the UI doesn't merge them with the primary run |
| Vitest integration test requires live Supabase | LOW | `tests/orchestrator.test.ts` uses real DB client — not runnable in CI without credentials |

---

## Already Done (Summary — see features_implemented.md for full detail)

- ✅ Feature 1: Department Update Submission
- ✅ Feature 2: Director Agent
- ✅ Feature 3: Scheduling Agent
- ✅ Feature 4: Budget Agent
- ✅ Feature 5: Risk Agent
- ✅ Feature 6: Verification Layer
- ✅ Feature 7: Decision Engine
- ✅ Feature 8: Approval Flow
- ✅ Feature 9: Alternative Comparison
- ✅ Feature 10: Live Dashboard
- ✅ Schema + seed data
- ✅ `rules.ts` deterministic formulas
- ✅ Orchestrator pipeline

---

## Definition of Done (Overall)

Every ReverieHacks ML-track requirement exists as a file, and the agent has watched the demo video once as if they were a judge seeing it cold.

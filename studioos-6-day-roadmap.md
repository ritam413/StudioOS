# StudioOS — 6-Day Build Roadmap

Deadline: Aug 17. Treat these 6 days as the *build*. Keep 2-3 days after as buffer for docs, video, and fixing whatever breaks under demo pressure — don't build into the wire.

Each day has a **Definition of Done**. Don't move to the next day until it's met — with Claude Code specifically, an unclear "done" state is how scope quietly balloons, because it'll keep "improving" something instead of stopping.

---

## Day 1 — Rules spec + scaffold (no agents yet)

**Goal:** Turn your meal-penalty/overtime research into a spec document Claude Code can build against, and get the skeleton running.

- Finish reading the meal-prep/overtime documentation and write it up as a **rules spec**: exact formulas, thresholds, edge cases (grace period, escalation tiers). This becomes literal input to Claude Code — not prose you explain once, but a reference file it re-reads.
- Write/finalize `09-agent-specifications.md` using the framework doc from earlier, with this rules spec embedded for Scheduling/Budget/Risk.
- Scaffold the repo: backend structure, DB schema (productions, department_updates, events, agent_logs), seed data for ONE realistic production day (the generator-failure scenario — actors, scenes, call times, locations).
- Get Claude Code to build the event ingestion endpoint (department submits update → lands in DB) — no AI yet, just plumbing.

**Definition of Done:** You can POST a fake department update and see it land in the database. Rules spec doc exists and is complete enough that you wouldn't need to explain meal penalties again in conversation with Claude Code.

---

## Day 2 — Director Agent + orchestration skeleton

**Goal:** Event comes in → gets classified → routing decision gets made. No specialist agents running yet, just the dispatch logic.

- Build Director Agent: takes raw event, classifies type, outputs which agents should run and in what order (the triage table from the framework doc).
- Build the event queue / orchestrator that will eventually call specialist agents — for now it can just log "would call: Scheduling, Budget, Risk."
- Test with 2-3 different event types (equipment failure, actor unavailability) to confirm routing logic isn't hardcoded to one scenario.

**Definition of Done:** Feed it your generator-failure event, Director Agent correctly identifies it as equipment failure and outputs the right agent order. Feed it a different event type, routing changes correctly.

---

## Day 3 — Scheduling Agent + Budget Agent (the reliability-critical day)

**Goal:** These two carry your demo's numeric story — build them so they're deterministic where it matters.

- Scheduling Agent: LLM reasons about scene reordering and cover sets, but turnaround-time and meal-window checks are **hardcoded functions**, not left to the LLM to remember.
- Budget Agent: same split — LLM explains/contextualizes, but the actual meal-penalty formula, overtime tiers, and grace period are **code**, not prompted-for math. This is the piece that has to be right every single run.
- Run both agents against your generator-failure scenario AND your "wait for repair" alternative — confirm Budget Agent correctly produces the bounded-vs-open-ended cost contrast from your mockup.

**Definition of Done:** Run the same scenario 5 times in a row — Scheduling and Budget Agent give the same numbers every time. If they don't, the formula is still living in the prompt, not in code — fix that before Day 4.

---

## Day 4 — Risk Agent + Verification + Decision Engine + Approval

**Goal:** Close the loop end to end, including the "agents catching each other" moment.

- Risk Agent: build the cascading-check logic (next-day actor availability, meal-window compounding) — this is the one that should genuinely reference Scheduling/Budget's outputs, not run in isolation.
- Verification layer: rule-based checks (double-booking, budget ceiling) — deliberately simple, this is not where you spend time.
- Decision Engine: the threshold function (auto-apply vs. route to approval).
- Wire the approval state: recommendation shown, human clicks approve/modify, plan updates.

**Definition of Done:** Full chain runs start to finish — event in, all 4 agents reason, verification passes, decision routes to approval, you approve, plan updates. This is your first true end-to-end run.

---

## Day 5 — UI + reliability hardening

**Goal:** Make the chain visible (you already have the visual reference from the mockup) and make it survive repeated runs.

- Build the dashboard: event feed, agent reasoning cards, approval card — reuse the layout/structure from the mockup we built, so you're implementing a known design, not designing while coding.
- Run the full scenario 10+ times back to back. Any run that produces a different number or a broken handoff — fix it now, not the night before submission.
- Test the "alternative option" flow (reorder vs. wait) since that's your strongest demo beat — confirm it's stable, not just correct once.

**Definition of Done:** You could hand this to someone else, have them click through the generator-failure scenario cold, and it works without you narrating around a bug.

---

## Day 6 — Single-prompt comparison + documentation + submission prep

**Goal:** Produce the actual required artifacts, not just the working system.

- Build the single-prompt comparison: same generator-failure scenario, one plain prompt to a base LLM vs. your 4-agent chain. This is where the meal-penalty research pays off directly — confirm the single prompt visibly misses the constraint your system catches.
- Finalize documentation (reasoning behind each agent, why rule-based logic was used where it was — this is a selling point, not a shortcut to hide).
- Flowchart PNG — already done.
- Script and record the demo video using the narrative arc (hook → first answer → the twist → payoff) from earlier.
- Package: repo public + license, submission form, all required files.

**Definition of Done:** Every ReverieHacks ML-track requirement exists as a file, and you've watched your own demo video once as if you were a judge seeing it cold.

---

## The one rule across all 6 days

When giving Claude Code instructions each day, **point it at the spec files, don't re-explain in chat**. If you find yourself typing the same explanation twice, that's a sign it belongs in the docs folder, not in a prompt — that's the whole reason the 19-file structure exists.

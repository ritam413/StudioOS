# StudioOS — Domain Rules (Adapted to Workflow)

Fitted to your generator-failure demo scenario. Two rules below are build-ready for Day 3; two are parked as documented future scope — kept in this file so they're not lost, but explicitly out of the 6-day build.

Baseline scenario numbers used throughout (keep these consistent everywhere — mockup, docs, code):
- Call time: 7:00 AM → meal deadline: 1:00 PM (6-hour window)
- Scene 15 affected department: **Lighting, 8 crew members**
- Currency: ₹ throughout (fixing the earlier $ inconsistency)

---

## RULE 1: Buffer Between Scenes — [BUILD — Scheduling Agent]

**Plain-language description**
Before finalizing a scene reorder, check whether the new scene block will cross the meal deadline. If it will, the fix must happen *before* the crossing — either start earlier or shorten the block — not be patched after the fact.

**Trigger condition**
Fires whenever Scheduling Agent proposes a new scene order (i.e., every time it evaluates a fix, not just once at initial planning).

**Formula**
```
Input:  scene_start_time, scene_duration, meal_deadline (default: call_time + 6h)
Output: buffer_needed (minutes), action

projected_end = scene_start_time + scene_duration

If projected_end <= meal_deadline:
    action = "no change needed"
Else:
    overrun = projected_end - meal_deadline
    action = "shift scene_start_time earlier by `overrun` minutes,
              OR shorten scene_duration by `overrun` minutes,
              OR insert meal break at meal_deadline and resume scene after"
```

**Edge cases**
- If shifting the start time would violate turnaround time for any actor, that option is invalid — fall through to "insert meal break and resume."
- If the scene can't be shortened (single continuous take), buffering-before is the only valid path — don't attempt a mid-scene meal call.

**Worked example**
Given: Scene 15 originally scheduled 12:15–1:20 PM (65 min), meal deadline 1:00 PM.
`projected_end (1:20) > meal_deadline (1:00)` → overrun = 20 min.
Result: shift scene start to 11:55 AM (projected end 1:00 PM exactly) — not a 15-min buffer added *after* the scene, which would worsen the overrun.

**Source:** Standard 6-hour meal-window convention, applied as a pre-check rather than a post-hoc patch (corrected from the earlier version, which buffered after the crossing already occurred).

**Confidence:** Medium — 6-hour window is a well-established convention; exact resolution strategy (shift vs. shorten vs. split) is a reasonable design choice, not a sourced standard.

---

## RULE 2: Meal Penalty Cost Accumulation — [BUILD — Budget Agent]

**Plain-language description**
When a meal deadline is missed, the penalty applies to the crew members actually affected by that specific delay — not the whole production.

**Trigger condition**
Fires when Budget Agent detects a delay that pushes a department's meal call past the deadline.

**Formula**
```
Input:  affected_crew_count (scoped to the delayed department, not total production),
        penalty_rate_per_person, penalty_tier (based on how far past deadline)
Output: total_penalty_cost

total_penalty_cost = affected_crew_count × penalty_rate_per_person × tier_multiplier
```
This build uses a single flat `penalty_rate_per_person` for the demo. Real productions vary this by union/role — noted as a known simplification, not hidden as a gap (see Confidence below).

**Worked example**
Given: Lighting department, 8 crew members, meal deadline missed by 20 min (Tier 1), flat rate ₹500/person.
`8 × ₹500 × 1 = ₹4,000` — this is the meal-penalty line item that feeds into Budget Agent's total (alongside generator rental + overtime, giving your existing ₹42,000 figure from the mockup).

**Edge cases**
- Different unions/roles have different rates in reality — flagged as a deliberate simplification for this build, not something the demo claims to handle.
- Only the department directly delayed is counted — a Lighting delay doesn't trigger penalties for Camera or Transport unless *their* meal call also gets pushed.

**Source:** Structure based on standard per-person penalty accumulation logic; exact ₹ rate is an illustrative placeholder for the demo, not a sourced union rate.

**Confidence:** Medium (corrected down from High — the multiplication logic is sound, but the flat rate isn't sourced from a real payroll document, so it shouldn't be presented as verified).

---

## RULE 1a: Grace Period Usage — [BUILD — Scheduling Agent, pre-check gate inside Rule 1]

**Plain-language description**
Before Rule 1 forces a full reschedule, check whether a short, justified extension can avoid the crossing entirely — this is the "else" branch Rule 1 runs through first, not a separate standalone check.

**Trigger condition**
Fires when a scene is projected to cross the meal deadline by a small margin (see Formula) AND a reason is given for continuing.

**Formula**
```
Input:  requested_extension_minutes, extension_reason, grace_period_used_today (bool)
Output: approved (bool)

allowed_grace_period_minutes = 12   // sourced value, see below

valid_reasons (tiered):
  Tier 1 — scene about to wrap
  Tier 2 — scene setup nearly complete
  Tier 3 — weather/safety makes stopping impractical

If grace_period_used_today == true:
    approved = false   // cannot chain grace periods against the same deadline
Elif extension_reason in valid_reasons AND requested_extension_minutes <= allowed_grace_period_minutes:
    approved = true
    grace_period_used_today = true
Else:
    approved = false   // falls through to Rule 1's reschedule logic, and Rule 2's penalty applies
```

**How this connects to Rule 1:** if `approved = true`, Rule 1 does nothing further — no reschedule, no penalty. If `approved = false`, Rule 1's reschedule/split logic runs, and if the deadline still gets missed, Rule 2 (Meal Penalty Cost) applies.

**Worked example**
Given: meal due 1:00 PM, Scene 15 finishing in 10 minutes (Tier 1 reason), grace period not yet used today.
`10 min <= 12 min AND reason valid AND not already used` → approved. Meal delayed to 1:10 PM, no penalty, no reschedule needed.

**Edge cases**
- Cannot be invoked twice against the same meal deadline — encoded above via `grace_period_used_today`, directly addressing the "shouldn't become routine" concern from your notes.
- Exact allowed duration varies by union agreement in reality — 12 minutes used here as a sourced, commonly-cited figure for the demo.

**Source:** Grace-period convention (~12 minutes before shooting must stop for meal) is a documented industry practice.

**Confidence:** Medium — the 12-minute figure is a commonly cited convention, not a single universal contractual number; the anti-chaining logic is a reasonable design addition, not itself sourced.

---

## RULE 5: Meal Penalties Indicate Scheduling Risk — [BUILD-LITE — Risk Agent, seeded stat, not live tracking]

**Plain-language description**
A pattern of repeated meal penalties across a shooting week suggests the schedule itself is unrealistic, not just today's event.

**Trigger condition**
Standardized to **shooting week** (fixing the inconsistency between "shooting day" in Inputs and "shooting week" in the worked example — week is used throughout below).

**Formula**
```
Input:  penalty_count_this_week (seeded/mocked for demo — see note below)
Output: scheduling_risk_level

0 penalties      → Healthy
1–2 penalties    → Warning
3+ penalties     → High scheduling risk → recommend schedule review
```

**Why this is "build-lite," not parked:** unlike the earlier Crew Welfare rule, this doesn't require you to build real cross-day tracking. For the demo, **seed `penalty_count_this_week` as a static value in your scenario data** (e.g., "4 penalties already logged this week" as a fact your demo world starts with) rather than building a live rolling counter. Risk Agent reads that seeded number, adds today's event if it crosses the deadline, and outputs the risk level — same narrative payoff, none of the multi-day state engineering.

**Worked example**
Given: 4 penalties already this week (seeded) + today's Scene 15 event crosses the deadline (assuming grace period wasn't approved) = 5 total.
`5 >= 3` → Risk = HIGH → "Recommend schedule review" appears in Risk Agent's output alongside the generator-failure analysis.

**Edge cases**
- Different productions tolerate different frequencies — thresholds above are a reasonable default, not a sourced standard; state this plainly in your docs.

**Source:** Your notes — thresholds are an invented, reasonable default, not sourced from a specific standard.

**Confidence:** Medium — the *logic* (count penalties, threshold into risk tiers) is standard risk-scoring pattern; the specific numbers (0 / 1-2 / 3+) are your own reasonable calibration, not sourced.

---

## RULE 6: Turnaround Time — [BUILD — Risk Agent, checks Scheduling Agent's proposed fix]

**Plain-language description**
Crew and cast are entitled to a minimum rest period between wrap one day and call time the next. If today's delay pushes wrap later without adjusting tomorrow's call time, it silently creates a "forced call" violation the Scheduling Agent's same-day fix wouldn't catch on its own — this is exactly the cascading, next-day impact your original Risk Agent concept was built around.

**Trigger condition**
Fires whenever a proposed fix changes today's wrap time, checked against tomorrow's already-scheduled call time.

**Formula**
```
Input:  todays_new_wrap_time, tomorrows_scheduled_call_time
Output: turnaround_hours, forced_call (bool)

standard_turnaround_hours = 12   // sourced, general industry standard

turnaround_hours = tomorrows_scheduled_call_time - todays_new_wrap_time

If turnaround_hours < standard_turnaround_hours:
    forced_call = true
    shortfall = standard_turnaround_hours - turnaround_hours
    recommend: "push tomorrow's call time back by `shortfall` to avoid forced-call penalty"
Else:
    forced_call = false
```

**Worked example**
Given: today's wrap, originally 7:00 PM, pushed to 7:30 PM by the generator-failure reschedule. Tomorrow's call is already set at 7:00 AM.
`turnaround_hours = 11.5` → `11.5 < 12` → forced call = true, shortfall = 0.5 hr.
Risk Agent flags: "Reordering Scene 15 pushes today's wrap 30 min later — unless tomorrow's 7:00 AM call is pushed to 7:30 AM, this creates a forced-call violation." This is the exact next-day cascading insight from your original problem framing, now backed by a real, checkable rule instead of a general "predicts downstream impact" claim.

**Edge cases**
- Exceptions exist for location shoots (reduced rest allowed under specific conditions) — out of scope for this build; note it as a simplification if asked.
- Applies per-person in reality (H/MU and ADs sometimes have different thresholds than actors) — this build uses one flat 12-hour threshold for the whole crew, a stated simplification.

**Source:** 12-hour standard is a widely cited general industry convention for crew/cast rest between wrap and next call, with a "forced call" penalty for violations.

**Confidence:** Medium — 12 hours is a commonly cited convention across sources, not a single universal contractual figure; exact thresholds vary by union/role/location.

---

## RULE 7: Overtime Tiers — [BUILD — Budget Agent]

**Plain-language description**
Crew pay isn't flat once a day runs long — it escalates in tiers, and Budget Agent needs to apply the right tier to the right hours, not a single flat overtime rate.

**Trigger condition**
Fires whenever a delay extends the shooting day duration for the affected crew.

**Formula**
```
Input:  hours_worked, hourly_rate
Output: total_pay

straight_hours = min(hours_worked, 8)
time_and_half_hours = max(0, min(hours_worked, 12) - 8)
double_time_hours = max(0, hours_worked - 12)

total_pay = (straight_hours × hourly_rate)
          + (time_and_half_hours × hourly_rate × 1.5)
          + (double_time_hours × hourly_rate × 2)
```
(Golden time — full day-rate per hour beyond 16 hrs — exists in real productions but isn't needed for a single 30-min-delay demo scenario; note as a future extension rather than building an unused tier.)

**Worked example**
Given: Lighting crew (8 people), hourly rate ₹300, day extends from a planned 12 hours to 12.5 hours because of the reschedule.
`straight_hours = 8, time_and_half_hours = 4, double_time_hours = 0.5`
Per person: `(8×300) + (4×300×1.5) + (0.5×300×2) = 2,400 + 1,800 + 300 = ₹4,500`
For 8 crew: `₹4,500 × 8 = ₹36,000` — this is the overtime line item Budget Agent adds alongside the ₹4,000 meal-penalty line item from Rule 2, feeding into the total cost figure shown in your dashboard mockup. (Note: once real formulas are wired in, your total may land somewhere other than the illustrative ₹42,000 from the mockup — that's expected; the mockup number was a placeholder, the formula is now the source of truth.)

**Edge cases**
- Real day-rate contracts often already bake in some overtime (e.g., a 12-hour day rate assumes 4 hrs of OT) — this build treats `hourly_rate` as a clean base rate for simplicity; note as a stated simplification.

**Source:** Straight time to 8 hrs, 1.5x from 8–12 hrs, 2x beyond 12 hrs is a widely cited standard tiering pattern (commonly referenced under IATSE-style agreements).

**Confidence:** Medium — the tier structure and thresholds are consistently cited across multiple industry sources; exact rates vary by union/contract/state.

---

## RULE 3: Include Meal Penalties During Planning — [PARKED — future scope]

**Why parked:** This requires scanning an entire day's schedule pre-emptively to predict penalty risk across every scene — a different mode of the product (proactive/full-schedule) from your reactive, single-event demo. Building this means running Rule 1's check across every scene in the production before day one, which is real additional scope your 6 days doesn't have room for.

**Where it belongs:** Mention in your documentation as a natural extension — "StudioOS could pre-flight an entire shoot schedule for penalty risk before the first day of production, using the same logic that currently runs reactively." This is a legitimate product-roadmap line, not a gap to apologize for.

---

## RULE 4: Crew Welfare Warning — [PARKED — future scope]

**Why parked:** Requires tracking penalty counts across multiple days (a rolling window / production-period concept), which is state your single-day demo scenario doesn't generate or need. No agent in your current 4 consumes this output.

**Where it belongs:** Same treatment — future scope line: "Repeated meal-penalty patterns could surface as a longitudinal crew-welfare signal for the Producer, beyond single-event cost tracking."

---

## What changed from your original drafts, in short

| Rule | Fixed |
|---|---|
| Buffer Between Scenes | Logic now prevents the crossing instead of patching it after — the 15-min-buffer-after-overrun error is corrected |
| Meal Penalty Cost | Crew count scoped to *affected* department (8), not total production (120); confidence downgraded to match actual sourcing; currency fixed to ₹ |
| Grace Period Usage | Folded into Rule 1 as a pre-check gate rather than a standalone rule; undefined "allowed grace period" fixed to a sourced 12-minute figure; anti-chaining logic added to enforce your own "shouldn't become routine" edge case |
| Meal Penalties = Scheduling Risk | Time window standardized to "shooting week"; kept in the 6-day build (not parked) via a seeded/mocked weekly count instead of building real live tracking |
| Planning-stage prediction | Kept as an idea, moved out of the 6-day build — it's a different product mode, not a quick add |
| Crew Welfare Warning | Same — kept as an idea, moved out — needs multi-day state your demo doesn't have |

These two BUILD rules are now ready to drop into `09-agent-specifications.md` under Scheduling Agent and Budget Agent respectively.

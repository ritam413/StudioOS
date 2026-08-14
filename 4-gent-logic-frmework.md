Section: "Why these 4, and not the other 4"
This is the scoping decision from way back — 8 agents down to 4, with Verification/Decision Engine/Approval demoted from LLM agents to plain code. The important line to hold onto: this isn't a shortcut you're hiding, it's a deliberate design argument ("LLM reasoning only where judgment is genuinely required"). That's the sentence to reuse almost verbatim in your PRD.

Section: "Director Agent"
Just a routing table — given an event type, which agents fire and in what order. This is the least domain-researched part, on purpose — it's dependency logic, not film-industry knowledge. Nothing here needs sourcing beyond common sense.

Section: "Scheduling Agent"
This is now partially superseded — it lists 4 rules at a high level (turnaround, meal window, forced call, cover sets), but your later studioos-adapted-rules.md formalized the real, sourced, code-ready versions of these: Rule 1 (Buffer Between Scenes), Rule 1a (Grace Period), Rule 6 (Turnaround Time). Treat this section as the first draft of the idea — the rules doc is the authoritative version now.

Section: "Budget Agent"
Same relationship — this names meal penalty escalation, grace period, and overtime tiers at a sketch level. Rule 2 (Meal Penalty Cost) and Rule 7 (Overtime Tiers) in the adapted-rules doc are the fully-worked, sourced, code-ready versions with actual formulas and worked examples. The "per diem/travel day" line here was never carried forward into a formal rule — it's a legitimate idea but currently unbuilt; worth a conscious call on whether it matters for your demo scenario (I'd guess no, since your scenario is a single-location shoot).

Section: "Risk Agent"
This is where the framework doc is still fully live and accurate — "actor availability chains" is exactly what became Rule 6 (Turnaround Time)'s demo example, and "compounding penalty risk... agents catching each other" is the design principle behind your entire alternative-comparison demo beat (Option A vs Option B). This section aged the best because it was describing behavior, not specific formulas.
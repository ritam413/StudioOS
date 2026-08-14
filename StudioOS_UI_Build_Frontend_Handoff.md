# StudioOS --- UI / Interaction Build Handoff

## 0. Purpose

This document is the implementation handoff for the StudioOS interface
discussed in the design conversation.

The goal is to build a **cinematic AI-agent workspace/control room**,
not a conventional SaaS admin dashboard.

The uploaded hand-drawn wireframe is the primary structural reference.
The visual direction is a **camera / film production aesthetic** using
muted cream, gray, black, and restrained amber/red accents.

The interface should communicate:

> **Agents are active workers inside a studio. The user observes them,
> inspects their work, receives a proposed solution, and makes the final
> decision.**

The experience must therefore combine: - agent orchestration - visual
spawning - agent inspection - execution/reporting - result
presentation - human approval/rejection - visible system updates after
approval - cinematic but restrained motion

------------------------------------------------------------------------

# 1. Core Product Concept

StudioOS is an agent workspace where multiple AI agents can exist and
work simultaneously.

The central interaction model is:

``` text
User
  ↓
Prompt / Task
  ↓
Agent spawned
  ↓
Agent executes
  ↓
Agent activity is visualized
  ↓
Agent produces result
  ↓
Human reviews result
  ↓
Approve OR Reject
  ↓
If approved:
System state is updated
```

If rejected:

``` text
Agent Result
     ↓
Human Rejects
     ↓
Optional rejection reason / feedback
     ↓
Agent can receive feedback
     ↓
Agent runs again
```

The key product principle is **human-in-the-loop execution**.

The agent should not appear to autonomously modify important system
state without human approval.

------------------------------------------------------------------------

# 2. Wireframe Structure

The uploaded wireframe contains the following major areas.

## 2.1 Top navigation / Studio header

The top area represents the StudioOS workspace.

It should contain: - StudioOS branding - workspace/project context -
primary navigation where appropriate - compact technical metadata if
useful

The header should feel more like a production/camera control interface
than a generic dashboard.

Example metadata:

``` text
STUDIOOS

PROJECT_01
24 FPS
TAKE 04
AGENTS 04
```

Do not overuse film terminology. It is a visual language, not a gimmick.

------------------------------------------------------------------------

# 3. Main Agent Workspace

The main central area is the **Studio Canvas**.

Do NOT make this feel like a rigid SaaS card grid.

Preferred model:

> Infinite/flexible workspace with floating agent cards.

Agents should have spatial separation.

Example:

``` text
                 [ RESEARCH ]



[ PLANNER ]                    [ WRITER ]



                 [ REVIEWER ]
```

The exact positions can be determined by the application.

Important:

-   Newly spawned agents should receive visually distinct positions.
-   Agents should not overlap.
-   Existing agents should be able to reflow when necessary.
-   The layout should remain readable when multiple agents exist.
-   Selected agents can become visually prominent.
-   Non-selected agents can subtly dim rather than disappear.

The workspace should feel like a **production floor / agent control
room**.

------------------------------------------------------------------------

# 4. Agent Cards

Each agent should be represented as a compact visual "film frame".

Avoid generic rounded SaaS cards.

Suggested structure:

``` text
┌─────────────────────────────┐
│ ● RESEARCH-01        ACTIVE │
│                             │
│        RESEARCHING          │
│                             │
│  ███████████░░░  78%        │
│                             │
│  TAKE 07        00:42       │
└─────────────────────────────┘
```

Possible metadata:

-   agent name
-   agent ID
-   status
-   current task
-   progress
-   elapsed time
-   take/run number
-   task number
-   output count
-   source count

Technical metadata should use a monospace font.

Example:

``` text
AGENT_04
TASK_017
TAKE_07
00:42:18
```

------------------------------------------------------------------------

# 5. Agent States

At minimum support these states:

``` text
IDLE
SPAWNING
RUNNING
WAITING
COMPLETED
APPROVAL_REQUIRED
APPROVED
REJECTED
IMPLEMENTING
ERROR
```

Suggested visual language:

``` text
IDLE          ○ IDLE
SPAWNING      ◉ SPAWNING
RUNNING       ● RUNNING
WAITING       ◌ WAITING
COMPLETED     ✓ COMPLETE
APPROVAL      ! REVIEW
APPROVED      ✓ APPROVED
REJECTED      × REJECTED
IMPLEMENTING  ◉ APPLYING
ERROR         × ERROR
```

The exact symbols can be replaced with icons, but the state must be
visually obvious.

------------------------------------------------------------------------

# 6. Agent Spawning Animation

Agent spawning is one of the signature StudioOS interactions.

The agent should NOT simply fade into existence.

Desired sequence:

``` text
small point
    ↓
expand
    ↓
card materializes
    ↓
card settles
    ↓
RUNNING state activates
```

Suggested conceptual animation:

``` text
Initial:
scale: 0.65
opacity: 0
blur: subtle

Materialization:
scale: 1.05
opacity: 1
blur: 0

Settle:
scale: 1
```

Use spring-like motion rather than a linear animation.

If multiple agents are spawned together, stagger them:

``` text
Agent 1 → 0.00s
Agent 2 → 0.08s
Agent 3 → 0.16s
Agent 4 → 0.24s
```

The exact timing should remain subtle and should be tuned during
implementation.

------------------------------------------------------------------------

# 7. Animation Library Strategy

Use separate tools for different animation responsibilities.

## Motion

Primary UI animation system.

Use Motion for: - agent spawning - hover interactions - card expansion -
layout/repositioning - selected states - tab switching - result/report
transitions - approval/rejection transitions - micro-interactions

Motion is preferred because these animations are directly tied to React
component state and lifecycle.

Relevant Motion concepts:

``` text
motion components
whileHover
AnimatePresence
layout
layoutId
stagger
spring transitions
```

## GSAP

Use GSAP selectively for cinematic/timeline-heavy interactions.

Use GSAP for: - agent-to-agent dispatch animations - data packets
travelling between agents - complex multi-stage cinematic sequences -
any animation requiring a precise timeline

Do NOT use GSAP for every normal UI interaction.

## Lenis

Lenis can remain responsible for smooth scrolling where applicable.

Overall:

``` text
React + Tailwind
       │
       ├── Motion → UI/state animation
       │
       ├── GSAP → cinematic timelines
       │
       └── Lenis → smooth scrolling
```

------------------------------------------------------------------------

# 8. Hover-Expand Interaction

The design should use the user's requested **Keeper UI 52-style hover
expansion** as a visual/reference direction.

Important implementation note:

The exact Keeper UI 52 source/component was not established in the
conversation. Therefore:

-   treat Keeper UI 52 as the desired interaction/reference
-   do not make the project depend on an unknown package
-   use Motion's equivalent expanding-card/shared-layout approach if
    necessary

Desired behavior:

Normal:

``` text
┌──────────────┐
│ RESEARCH     │
│ ● RUNNING    │
└──────────────┘
```

Expanded:

``` text
┌──────────────────────────────────┐
│ RESEARCH AGENT               ×   │
│ ● RUNNING                        │
│                                  │
│ TASK                             │
│ Analyse competitor pricing       │
│                                  │
│ PROGRESS                         │
│ ████████████░░ 82%              │
│                                  │
│ ACTIVITY                         │
│ 00:14 Source discovery           │
│ 00:31 Data analysis              │
│ 01:42 Generating solution        │
└──────────────────────────────────┘
```

Preferred implementation: - shared layout animation - `layoutId` where
appropriate - spring transition - preserve the rest of the workspace -
avoid hard page navigation - avoid jarring resizing

The expanded state can function as the agent's detailed inspector.

------------------------------------------------------------------------

# 9. Agent Inspector / Right-Side Panel

The wireframe contains a right-side report/inspection area.

Keep this panel.

Its purpose is to answer:

> What is this agent doing and what did it produce?

The panel should have two primary views:

``` text
REPORT
RESULT
```

Use a small navigation control at the top.

Example:

``` text
┌──────────────────────────────────┐
│ REPORT              RESULT       │
├──────────────────────────────────┤
│                                  │
│ dynamic content                  │
│                                  │
└──────────────────────────────────┘
```

------------------------------------------------------------------------

# 10. REPORT View

The REPORT view represents execution and context.

While an agent is running, it should show information such as:

``` text
INCIDENT REPORT

Problem
Delivery delays are causing...

AGENT ACTIVITY

● Investigating
● Analysing delay patterns
○ Generating solution

CURRENT TASK

Analyse the current delay...

PROMPT

"Analyse the current delay..."
```

Potential sections: - problem - objective - prompt - current task -
activity timeline - agent status - execution progress - generated
artifacts - sources / evidence - execution metadata

The report should remain available even after the agent finishes.

------------------------------------------------------------------------

# 11. RESULT View

When the agent finishes, the RESULT view becomes available.

Do NOT replace the REPORT view.

Instead:

``` text
REPORT ↔ RESULT
```

Both remain accessible.

The user should be able to switch between:

> What was requested / what happened

and:

> What the agent recommends

This is a key UX requirement.

------------------------------------------------------------------------

# 12. Result Content

The result page should focus on the actual business/operational outcome.

Example:

``` text
SOLUTION

Optimise dispatch allocation using
dynamic agent scheduling.

EXPECTED IMPACT

₹42,000
Estimated monthly savings

18%
Reduction in delay cost

31%
Faster resolution

RECOMMENDATION

Implement dynamic dispatch...

[ REJECT ]       [ ✓ APPROVE ]
```

The actual numbers must come from application state/data.

Do not hard-code the example values above into the production experience
unless they are explicitly part of the demo dataset.

The result can contain: - proposed solution - reasoning summary -
expected savings - expected cost reduction - expected time reduction -
risk - implementation impact - affected systems - recommendation -
evidence - confidence - generated artifacts

------------------------------------------------------------------------

# 13. Report ↔ Result Transition

Switching between REPORT and RESULT should feel like changing the
clipboard/document being viewed, not navigating to another page.

Recommended animation:

``` text
Old content:
opacity 1
x: 0

↓

opacity 0
x: -10

New content:
opacity 0
x: +10

↓

opacity 1
x: 0
```

Target duration:

``` text
250–350ms
```

Keep it subtle.

The user should always understand that they are still inspecting the
same agent run.

------------------------------------------------------------------------

# 14. Human Approval Flow

The RESULT view is where human intervention happens.

The final action should be:

``` text
[ REJECT ]       [ ✓ APPROVE ]
```

The user is explicitly deciding whether the proposed solution can modify
the simulated system.

Approval must have a real UI consequence.

Do NOT simply show:

``` text
✓ Approved
```

Instead:

``` text
RESULT
   ↓
APPROVE
   ↓
IMPLEMENTING...
   ↓
Updating system state
   ↓
Completed
   ↓
Dashboard values change
```

------------------------------------------------------------------------

# 15. Approval Implementation State

After approval:

``` text
IMPLEMENTING...

● Updating dispatch policy
● Updating delay configuration
● Recalculating cost
○ Completed
```

The agent can temporarily enter:

``` text
IMPLEMENTING
```

Then:

``` text
APPROVED
```

The system should visibly update affected metrics.

Example:

``` text
BEFORE

Delay Cost
₹2,41,000

Confidential Cost
₹87,000
```

After implementation:

``` text
AFTER

Delay Cost
₹1,99,000   ↓ ₹42,000

Confidential Cost
₹71,000     ↓ ₹16,000
```

Again, these are conceptual/demo values, not fixed requirements.

The important requirement is:

> Approval must cause a visible state change in StudioOS.

------------------------------------------------------------------------

# 16. Rejection Flow

Reject should also be meaningful.

Preferred flow:

``` text
REJECT
  ↓
Optional feedback
  ↓
Rejected
```

Possible reasons:

``` text
Too expensive
Not feasible
Incorrect analysis
Need another approach
Other
```

The rejection feedback can be sent back into the agent context.

Conceptually:

``` text
Agent Result
     ↓
Human Rejects
     ↓
Human Feedback
     ↓
Agent receives feedback
     ↓
Agent reruns
```

This creates:

``` text
Agent → Human → Agent
```

rather than only:

``` text
Agent → Human
```

This feedback loop can initially be implemented as a simple state
transition and expanded later.

------------------------------------------------------------------------

# 17. Agent Dispatch Animation

Agent-to-agent communication should be visually represented.

Example:

``` text
[ RESEARCH ] ─────────────────→ [ WRITER ]
                    ●
                 dispatch
```

The travelling object can represent a data packet / result.

Possible packet content:

``` text
┌──────────────┐
│ DISPATCH     │
│ research.md  │
│ 18.4 KB      │
└──────────────┘
```

Desired sequence:

``` text
Source Agent
   ↓
Dispatch event
   ↓
Data packet appears
   ↓
Packet travels along path
   ↓
Target Agent receives it
   ↓
Target Agent changes state
```

This should be one of the most visually distinctive StudioOS
interactions.

Use GSAP if the dispatch requires a complex timeline.

------------------------------------------------------------------------

# 18. Selected Agent Behaviour

When an agent is selected:

-   selected agent becomes visually prominent
-   other agents can dim slightly
-   workspace remains visible
-   inspector updates to selected agent
-   no hard page navigation

Example:

``` text
Selected:

[ RESEARCH ]
████████████

Others:

[ PLANNER ]  [ WRITER ]
     60%       60% opacity
```

Do not completely hide other agents.

The user should retain spatial awareness of the entire Studio.

------------------------------------------------------------------------

# 19. Visual Theme

The theme should communicate:

> camera body + film negative + cinema control room + modern developer
> tool

Avoid turning the interface into a literal movie website.

The film theme should be **felt before it is noticed**.

Use mostly neutral colors and restrained accents.

## Suggested palette

``` text
Background
#0B0B0A

Panel
#121210

Elevated panel
#191816

Border
#292722

Primary text
#E8E4D8

Secondary text
#8D8A80

Film amber
#D6A84F

Active / recording red
#E05A47

Success
#8FAF72

Dispatch accent
#C7A35A
```

Design ratio:

``` text
~90% neutral
~10% accent
```

Do not make the entire interface amber.

------------------------------------------------------------------------

# 20. Typography

Use two typography families.

## UI font

Prefer something clean such as: - Inter - Geist - IBM Plex Sans

## Technical font

Use: - JetBrains Mono - IBM Plex Mono

Use the monospace font for: - agent IDs - task IDs - timestamps - run
numbers - system metadata - technical status labels

Example:

``` text
RESEARCH AGENT

AGENT_04
TASK_017
TAKE_07
00:42:18
```

------------------------------------------------------------------------

# 21. Film Aesthetic Details

Use subtle film-inspired details:

-   film-frame borders
-   technical metadata
-   tiny perforation motifs
-   viewfinder-inspired status indicators
-   exposure/recording-inspired indicators
-   contact-sheet-like spacing
-   muted cream typography
-   subtle grain if performance allows

Avoid: - excessive film strips - excessive sepia - literal camera
graphics everywhere - decorative clutter - heavy textures that reduce
readability

The visual system should remain professional.

------------------------------------------------------------------------

# 22. Motion Hierarchy

There should be three levels of motion.

## Micro motion

For: - hover - tab switch - status changes - buttons

Duration:

``` text
100–350ms
```

## UI motion

For: - agent spawning - agent expansion - layout changes - selection

Duration:

``` text
400–700ms
```

## Cinematic motion

For: - dispatch - major system events - multi-step sequences

Duration:

``` text
700–1500ms
```

Do not animate everything.

Motion must communicate meaning.

------------------------------------------------------------------------

# 23. Component Architecture

Recommended conceptual component structure:

``` text
StudioOS
│
├── StudioHeader
│
├── StudioCanvas
│   ├── AgentLayer
│   │   ├── AgentCard
│   │   ├── AgentCard
│   │   └── AgentCard
│   │
│   ├── AgentConnections
│   └── DispatchAnimation
│
├── AgentInspector
│   ├── InspectorNavigation
│   │   ├── ReportTab
│   │   └── ResultTab
│   │
│   ├── ReportView
│   │   ├── Problem
│   │   ├── Prompt
│   │   ├── ActivityTimeline
│   │   └── ExecutionMetadata
│   │
│   └── ResultView
│       ├── Solution
│       ├── ImpactMetrics
│       ├── Recommendation
│       └── ApprovalControls
│
└── StudioStatusBar
```

------------------------------------------------------------------------

# 24. Suggested Agent Data Model

Use a state model that supports the entire lifecycle.

Conceptually:

``` ts
type AgentStatus =
  | "idle"
  | "spawning"
  | "running"
  | "waiting"
  | "completed"
  | "approval_required"
  | "approved"
  | "rejected"
  | "implementing"
  | "error";

type Agent = {
  id: string;
  name: string;
  status: AgentStatus;

  task: string;
  prompt?: string;

  progress: number;

  createdAt: string;
  startedAt?: string;
  completedAt?: string;

  position: {
    x: number;
    y: number;
  };

  report: {
    problem?: string;
    objective?: string;
    activity: ActivityEvent[];
  };

  result?: {
    solution: string;
    recommendation?: string;
    expectedSavings?: number;
    delayReduction?: number;
    timeReduction?: number;
    risks?: string[];
  };

  humanDecision?: {
    type: "approved" | "rejected";
    feedback?: string;
    timestamp: string;
  };
};
```

This is conceptual. Adapt it to the project's actual backend/data model.

------------------------------------------------------------------------

# 25. Important State Machine

The agent lifecycle should be explicit.

``` text
IDLE
 ↓
SPAWNING
 ↓
RUNNING
 ↓
COMPLETED
 ↓
APPROVAL_REQUIRED
 ├───────────────┐
 ↓               ↓
APPROVED        REJECTED
 ↓               ↓
IMPLEMENTING    FEEDBACK
 ↓               │
APPROVED         └──→ RUNNING
```

Errors can branch from any processing state:

``` text
RUNNING → ERROR
IMPLEMENTING → ERROR
```

This state machine should drive UI state instead of manually triggering
unrelated animations.

------------------------------------------------------------------------

# 26. Accessibility / Usability Requirements

Even though the design is cinematic:

-   animations must not prevent interaction
-   buttons must have clear labels
-   hover expansion should also be accessible through click/focus
-   keyboard navigation should work
-   selected agent must have a clear focus state
-   status should not rely only on color
-   reduced-motion preference should be respected
-   approval/rejection must require deliberate interaction

Important:

> Hover is a visual enhancement, not the only way to access agent
> details.

------------------------------------------------------------------------

# 27. Responsive Behaviour

Desktop is the primary target because StudioOS is a
workspace/control-room interface.

Still define reasonable behaviour for smaller screens.

Desktop:

``` text
Canvas + Inspector
```

Tablet:

``` text
Canvas
+
Inspector as overlay/drawer
```

Mobile:

``` text
Agent workspace
↓
Select agent
↓
Inspector becomes full-screen/bottom sheet
```

Do not force the desktop three-column composition onto narrow screens.

------------------------------------------------------------------------

# 28. Performance Requirements

The UI may contain many animated agents.

Therefore:

-   animate transforms/opacity where possible
-   avoid expensive layout thrashing
-   do not continuously animate every agent
-   stop unnecessary animations when agents are idle
-   keep dispatch animations event-driven
-   use GPU-friendly transforms
-   use layout animations selectively
-   clean up animation instances when components unmount
-   respect reduced-motion preferences

The cinematic effect should not compromise workspace responsiveness.

------------------------------------------------------------------------

# 29. What Should Feel Special

The implementation should prioritize these moments:

### 1. Agent spawning

The agent visibly materializes.

### 2. Agent working

The card communicates active processing.

### 3. Agent dispatch

A visual packet travels from one agent to another.

### 4. Agent completion

The agent changes to a completed/review state.

### 5. Result reveal

The RESULT view becomes available.

### 6. Human approval

The user makes the decision.

### 7. Implementation

The system visibly applies the approved solution.

### 8. Updated state

The dashboard reflects the outcome.

These are the key demo moments.

------------------------------------------------------------------------

# 30. What NOT to Build

Avoid:

-   generic admin dashboard styling
-   excessive rounded cards
-   bright SaaS gradients
-   excessive glassmorphism
-   excessive yellow/orange
-   unnecessary animations
-   replacing REPORT with RESULT
-   approval buttons that do nothing
-   purely decorative agent movement
-   agents overlapping randomly
-   hard page navigation for inspector interactions

------------------------------------------------------------------------

# 31. Recommended Implementation Order

Build in this order.

## Phase 1 --- Static shell

-   Studio header
-   central canvas
-   agent cards
-   right inspector
-   report/result navigation
-   film-inspired design tokens

## Phase 2 --- Agent state

-   agent model
-   status transitions
-   progress
-   activity timeline
-   selection

## Phase 3 --- Motion

-   spawning
-   hover expansion
-   selected state
-   layout/repositioning
-   report/result transitions

## Phase 4 --- Dispatch

-   agent connection
-   data packet
-   GSAP dispatch animation
-   receiving-agent state transition

## Phase 5 --- Human-in-the-loop

-   result generation
-   approval
-   rejection
-   feedback
-   implementation state

## Phase 6 --- System consequences

-   update metrics
-   update affected dashboard values
-   show before/after
-   completion state

## Phase 7 --- Polish

-   typography
-   micro-interactions
-   film details
-   accessibility
-   reduced motion
-   responsive layout
-   performance optimization

------------------------------------------------------------------------

# 32. Definition of Done

The StudioOS implementation is considered successful when:

-   [ ] The uploaded wireframe structure is represented in the UI.
-   [ ] The interface visually follows the camera-film aesthetic.
-   [ ] Agents exist as spatially separated workspace objects.
-   [ ] Agents can spawn with a materialization animation.
-   [ ] Agents have clear lifecycle states.
-   [ ] Hover/focus interaction expands an agent.
-   [ ] Expanded agent information does not require a full page
    navigation.
-   [ ] The right-side inspector exists.
-   [ ] REPORT and RESULT are separate switchable views.
-   [ ] REPORT remains accessible after completion.
-   [ ] RESULT becomes available after an agent finishes.
-   [ ] RESULT displays the proposed solution and impact.
-   [ ] APPROVE and REJECT are meaningful actions.
-   [ ] APPROVE triggers an implementation state.
-   [ ] Approval visibly changes relevant system metrics/state.
-   [ ] REJECT can capture human feedback.
-   [ ] Agent-to-agent dispatch has a visible animation.
-   [ ] Motion is used for state-driven UI animation.
-   [ ] GSAP is reserved for cinematic/timeline-heavy interactions.
-   [ ] Lenis remains available for smooth scrolling where appropriate.
-   [ ] The interface remains readable and performant.
-   [ ] Motion is restrained and meaningful rather than decorative.

------------------------------------------------------------------------

# 33. Final Design Direction

The final StudioOS experience should feel like:

``` text
        MODERN AGENT PLATFORM
                 +
        CINEMA CONTROL ROOM
                 +
          CAMERA UI DETAILS
                 +
       HUMAN-IN-THE-LOOP SYSTEM
```

The most important principle:

> **The film aesthetic is the visual language; the agent lifecycle is
> the interaction language.**

The interface should communicate that something is actually happening:

``` text
SPAWN
  ↓
WORK
  ↓
DISPATCH
  ↓
COMPLETE
  ↓
REVIEW
  ↓
APPROVE / REJECT
  ↓
IMPLEMENT
  ↓
SYSTEM CHANGES
```

That lifecycle is the heart of StudioOS.

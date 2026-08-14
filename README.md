# StudioOS — Multi-Agent Film Production Operations Platform

> **ReverieHacks ML Track Project Submission**  
> StudioOS is a real-time multi-agent AI system designed for Bollywood film production operations. It ingests unexpected disruptions on set (equipment failures, actor unavailability, weather, location issues) and runs a 4-agent dynamic swarm — **Director, Scheduling, Budget, and Risk** — backed by a **Deterministic Pure Rules Engine** to output Producer-ready recommendations with exact cost precision and labor contract protection.

---

## 🎬 Benchmark: Single LLM Prompt vs. StudioOS Swarm

| Metric / Constraint Rule | Naive Single LLM Prompt (GPT-4 / Claude) | StudioOS Multi-Agent Engine + Pure Rules |
|---|---|---|
| **Rule 2: Meal Penalty** | ❌ **MISSED** (Guessed ₹0 or ungrounded estimate) | ✅ **EXACT ₹4,000** (Pure function calculation across 50 crew members) |
| **Rule 6: Turnaround Rest** | ❌ **IGNORED** (Assumed 45m wrap shift doesn't impact next morning call) | ✅ **DETECTED** (Flagged 12h rest breach & forced call penalty) |
| **Rule 1a: Grace Period Cap** | ❌ **HALLUCINATED** (Assumed 45m grace window allowed) | ✅ **ENFORCED** (Hard 12-minute cap enforced) |
| **Safety Guardrails** | ❌ **NONE** (Un-verified text generation) | ✅ **PASSED** (Deterministic Double-booking & Budget Ceiling checks) |
| **Confidence Precision** | ⚠️ **UNGROUNDED** (Hallucinated high confidence 0.90) | ✅ **SCORED** (Deduction-based confidence engine 0.65) |

---

## 🏗 System Architecture

```
                                  DEPARTMENT DISRUPTION (e.g. Generator Failure)
                                                         │
                                                         ▼
                                               POST /api/events
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │     DIRECTOR AGENT      │
                                            └─────────────────────────┘
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │    SCHEDULING AGENT     │ (Rules 1, 1a, 6)
                                            └─────────────────────────┘
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │      BUDGET AGENT       │ (Rules 2, 7)
                                            └─────────────────────────┘
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │       RISK AGENT        │ (Rules 5, 6)
                                            └─────────────────────────┘
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │   VERIFICATION LAYER    │ (Rules-based only)
                                            └─────────────────────────┘
                                                         │
                                                         ▼
                                            ┌─────────────────────────┐
                                            │     DECISION ENGINE     │
                                            └─────────────────────────┘
                                                         │
                                    ┌────────────────────┴────────────────────┐
                                    ▼                                         ▼
                         Confidence >= 0.95                         Confidence < 0.95
                       (Auto-Apply to DB)                       (Producer Approval Board)
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18 or higher
- **npm**: v9 or higher
- **Supabase**: Free-tier PostgreSQL instance with Realtime enabled
- **Anthropic API Key**: Claude API key (or Groq / Gemini backup keys)

### 2. Clone & Install
```bash
git clone https://github.com/ritam413/StudioOS.git
cd StudioOS
npm install
```

### 3. Environment Configuration
Create a `.env.local` file in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ANTHROPIC_API_KEY=<your-anthropic-key>
```

### 4. Database Setup (Supabase SQL Editor)
Run the following scripts in your Supabase SQL Editor in order:
1. `schema.sql`: Creates all tables (`productions`, `departments`, `crew_members`, `scenes`, `department_updates`, `events`, `agent_runs`, `decisions`, `approvals`, `production_stats`) and enables Supabase Realtime subscriptions.
2. `seed.sql`: Seeds the DUNE generator failure scenario (Stage 3, 50 crew members, 4 historical penalties).

### 5. Launch Local Dev Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📡 API Endpoints

- **`POST /api/events`**: Primary ingestion endpoint. Ingests raw disruption events, writes to DB, and executes the 4-agent orchestrator synchronously.
- **`POST /api/decisions/:id/approve`**: Producer approval gate. Approves or rejects recommendations and updates scene call sheets in Supabase.
- **`GET /api/decisions/:id/alternative`**: Re-runs Scheduling, Budget, and Risk agents on alternative options (e.g. Option A Reorder vs Option B Standby Wait).
- **`GET /api/decisions/:id/single-prompt`**: Single-prompt benchmark endpoint comparing naive un-orchestrated LLMs with StudioOS.

---

## 📁 Documentation Roadmap

- [`docs/context.md`](file:///d:/Games/Hckthons/StudioOS/docs/context.md): Comprehensive system context & tech stack architecture.
- [`docs/05-reasoning-architecture.md`](file:///d:/Games/Hckthons/StudioOS/docs/05-reasoning-architecture.md): In-depth write-up of multi-agent vs pure-function rules.
- [`docs/06-demo-script.md`](file:///d:/Games/Hckthons/StudioOS/docs/06-demo-script.md): Step-by-step judge narrative script for demo video recording.
- [`docs/features_implemented.md`](file:///d:/Games/Hckthons/StudioOS/docs/features_implemented.md): Full history of implemented features.

---

## 🧪 Testing

Run the full end-to-end Vitest integration suite:
```bash
npm test
```

---

## 📄 License

Distributed under the MIT License. See [`LICENSE`](file:///d:/Games/Hckthons/StudioOS/LICENSE) for details.

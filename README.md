# StudioOS

Multi-agent AI platform for Bollywood film production operations. Ingests real-time on-set disruptions and runs a 4-agent pipeline (Director → Scheduling → Budget → Risk) to produce Producer-ready recommendations.

Built for **ReverieHacks ML Track**.

---

## Prerequisites

- Node.js 18+
- npm
- A [Supabase](https://supabase.com) project (free tier is fine)
- An [Anthropic](https://console.anthropic.com) API key (Claude)

---

## 1. Clone & Install

```bash
git clone <repo-url>
cd StudioOS
npm install
```

---

## 2. Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
ANTHROPIC_API_KEY=<your-anthropic-key>
```

Get these from:
- **Supabase:** Project Settings → API
- **Anthropic:** https://console.anthropic.com/keys

---

## 3. Database Setup (Backend)

Run both SQL files in your **Supabase SQL Editor** (in this order):

### Step 1 — Create schema

Copy and run the contents of `schema.sql`:

```
Supabase Dashboard → SQL Editor → New Query → paste schema.sql → Run
```

This creates all tables (`productions`, `departments`, `crew_members`, `scenes`, `department_updates`, `events`, `agent_runs`, `decisions`, `approvals`, `production_stats`) and enables Supabase Realtime on `agent_runs`, `decisions`, and `events`.

### Step 2 — Seed demo data

Copy and run the contents of `seed.sql`:

```
Supabase Dashboard → SQL Editor → New Query → paste seed.sql → Run
```

This inserts one complete demo production day — the generator-failure scenario with pre-seeded actors, scenes, call times, crew rates, and `penalty_count_this_week = 4`.

> **Re-seeding:** If you need to reset to a clean demo state, re-run `schema.sql` first (it drops and recreates all tables), then re-run `seed.sql`.

---

## 4. Run the Frontend (+ API Routes)

StudioOS is a Next.js full-stack app — the frontend and backend API routes run together in one dev server.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The dev server serves:
- **Frontend:** React dashboard at `/`
- **API routes (backend):**
  - `POST /api/events` — submit a department update, triggers the full 4-agent pipeline
  - `POST /api/decisions/:id/approve` — Producer approve/reject
  - `GET /api/decisions/:id/alternative` — re-run pipeline against a second option

---

## 5. Demo Flow

1. Open the dashboard at [http://localhost:3000](http://localhost:3000)
2. Fill in the **Department Update Form** (the seeded IDs pre-populate automatically)
   - Set `update_type` → `equipment_failure`
   - Set `delay_minutes` → `50`
   - Add a description, e.g. "Generator failure on Stage 3"
3. Click **Dispatch Event**
4. Watch the **Agent Timeline** — Director → Scheduling → Budget → Risk cards appear via Supabase Realtime
5. The **Producer Decision Gate** shows the recommendation, cost impact, and confidence score
6. Click **Approve** or **Show Alternative** to compare Option A vs. Option B side-by-side

---

## 6. Run Tests

The integration test runs the full orchestrator pipeline against a live Supabase connection:

```bash
npm test
```

> Requires `.env.local` to be configured with valid Supabase credentials. The test creates real rows in your database.

---

## Project Structure

```
app/                    Next.js pages + API routes
components/             UI components (dashboard, agent cards, approval flow)
lib/
  agents/               4 specialist agents + deterministic rules.ts
  orchestrator.ts       Pipeline runner
  decisionEngine.ts     Confidence scorer + auto-apply logic
  verification.ts       Rule-based conflict checker
docs/                   Project documentation
  context.md            Current architecture and state
  features_implemented.md  Completed feature log
  tracker.md            Active development status
schema.sql              Database schema (run first)
seed.sql                Demo data (run second)
```

---

## Tech Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI | React 19 + Tailwind CSS v4 |
| Database | Supabase (PostgreSQL) |
| Realtime | Supabase Realtime |
| AI | Anthropic Claude |
| Testing | Vitest |

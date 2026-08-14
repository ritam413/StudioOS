-- schema.sql
-- Database schema for StudioOS. Initialize this in your Supabase SQL Editor (public schema).

-- Drop existing tables if they exist to start fresh
DROP TABLE IF EXISTS approvals CASCADE;
DROP TABLE IF EXISTS decisions CASCADE;
DROP TABLE IF EXISTS agent_runs CASCADE;
DROP TABLE IF EXISTS events CASCADE;
DROP TABLE IF EXISTS department_updates CASCADE;
DROP TABLE IF EXISTS production_stats CASCADE;
DROP TABLE IF EXISTS scenes CASCADE;
DROP TABLE IF EXISTS crew_members CASCADE;
DROP TABLE IF EXISTS departments CASCADE;
DROP TABLE IF EXISTS productions CASCADE;

-- Core production data
CREATE TABLE productions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  start_date date,
  end_date date,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id uuid REFERENCES productions(id) ON DELETE CASCADE,
  name text NOT NULL  -- 'Lighting', 'Camera', etc.
);

CREATE TABLE crew_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid REFERENCES departments(id) ON DELETE CASCADE,
  name text NOT NULL,
  hourly_rate numeric NOT NULL  -- feeds Rule 7 (Overtime Tiers)
);

CREATE TABLE scenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id uuid REFERENCES productions(id) ON DELETE CASCADE,
  scene_number int NOT NULL,
  location text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  status text DEFAULT 'scheduled'  -- scheduled | in_progress | completed | rescheduled
);

-- Event pipeline
CREATE TABLE department_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id uuid REFERENCES productions(id) ON DELETE CASCADE,
  department_id uuid REFERENCES departments(id) ON DELETE CASCADE,
  scene_id uuid REFERENCES scenes(id) ON DELETE CASCADE,
  update_type text NOT NULL,  -- 'equipment_failure' | 'actor_unavailable' | 'weather' | 'location_issue'
  description text,
  delay_minutes int,
  submitted_at timestamptz DEFAULT now()
);

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_update_id uuid REFERENCES department_updates(id) ON DELETE CASCADE,
  status text DEFAULT 'pending',  -- pending | processing | resolved
  created_at timestamptz DEFAULT now()
);

-- Agent execution log — this table is what Realtime subscribes to
-- for the live agent-card feed on the dashboard
CREATE TABLE agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  agent_name text NOT NULL,  -- 'director' | 'scheduling' | 'budget' | 'risk'
  input jsonb,
  output jsonb,
  reasoning text,
  rule_flags jsonb,  -- which codified rules fired, e.g. ["turnaround_violation", "grace_period_denied"]
  created_at timestamptz DEFAULT now()
);

-- Decision + approval
CREATE TABLE decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  recommendation jsonb,  -- the fix: new scene order, cost, etc.
  total_cost_impact numeric,
  confidence numeric,
  auto_applied boolean DEFAULT false,
  status text DEFAULT 'pending_approval',  -- pending_approval | approved | rejected | modified | auto_applied
  created_at timestamptz DEFAULT now()
);

CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  decision_id uuid REFERENCES decisions(id) ON DELETE CASCADE,
  action text,  -- 'approve' | 'reject' | 'modify'
  notes text,
  decided_at timestamptz DEFAULT now()
);

-- Seeded stat for Rule 5 (Scheduling Risk)
CREATE TABLE production_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_id uuid REFERENCES productions(id) ON DELETE CASCADE,
  week_number int,
  penalty_count_this_week int DEFAULT 0  -- seeded for demo, not computed live
);

-- Enable Supabase Realtime for target tables
ALTER PUBLICATION supabase_realtime ADD TABLE agent_runs;
ALTER PUBLICATION supabase_realtime ADD TABLE decisions;
ALTER PUBLICATION supabase_realtime ADD TABLE events;

-- seed.sql
-- Seed script for the single-location production day generator-failure demo scenario.
-- Day 4 of 6. All tables are located under the default 'public' schema.

-- 1. Insert production
INSERT INTO productions (id, name, start_date, end_date)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'StudioOS Demo Production',
  '2026-08-04',
  '2026-08-10'
);

-- 2. Insert Lighting department
INSERT INTO departments (id, production_id, name)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Lighting'
);

-- 3. Insert Lighting crew members (8 crew members, hourly rate ₹300 per person)
INSERT INTO crew_members (id, department_id, name, hourly_rate) VALUES
('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222222', 'Crew Lead 1', 300),
('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222222', 'Gaffer 1', 300),
('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222222', 'Electrician 1', 300),
('33333333-3333-3333-3333-333333333304', '22222222-2222-2222-2222-222222222222', 'Electrician 2', 300),
('33333333-3333-3333-3333-333333333305', '22222222-2222-2222-2222-222222222222', 'Electrician 3', 300),
('33333333-3333-3333-3333-333333333306', '22222222-2222-2222-2222-222222222222', 'Best Boy Electric', 300),
('33333333-3333-3333-3333-333333333307', '22222222-2222-2222-2222-222222222222', 'Lighting Tech 1', 300),
('33333333-3333-3333-3333-333333333308', '22222222-2222-2222-2222-222222222222', 'Lighting Tech 2', 300);

-- 4. Insert scenes scheduled for today (Day 4 of production, Aug 7, 2026)
-- Call time is 7:00 AM.
-- Scene 15: originally scheduled 12:15 PM - 1:20 PM (65 minutes), crosses the 1:00 PM meal deadline (call + 6 hours)
INSERT INTO scenes (id, production_id, scene_number, location, scheduled_start, scheduled_end, status) VALUES
(
  '55555555-5555-5555-5555-555555555512',
  '11111111-1111-1111-1111-111111111111',
  12,
  'Main Office - Interior',
  '2026-08-07 07:00:00+05:30',
  '2026-08-07 10:00:00+05:30',
  'completed'
),
(
  '55555555-5555-5555-5555-555555555514',
  '11111111-1111-1111-1111-111111111111',
  14,
  'Corridor - Interior',
  '2026-08-07 10:15:00+05:30',
  '2026-08-07 12:00:00+05:30',
  'completed'
),
(
  '55555555-5555-5555-5555-555555555515',
  '11111111-1111-1111-1111-111111111111',
  15,
  'Main Hallway - Interior',
  '2026-08-07 12:15:00+05:30',
  '2026-08-07 13:20:00+05:30',
  'scheduled'
),
(
  '55555555-5555-5555-5555-555555555516',
  '11111111-1111-1111-1111-111111111111',
  16,
  'Breakroom - Interior',
  '2026-08-07 14:20:00+05:30',
  '2026-08-07 19:00:00+05:30',
  'scheduled'
);

-- 5. Seed weekly penalty stats for Rule 5 (Scheduling Risk)
-- Already 4 penalties logged this week prior to today (Day 4 of shoot)
INSERT INTO production_stats (production_id, week_number, penalty_count_this_week)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  1,
  4
);

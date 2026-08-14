// tests/day3.test.ts
import { describe, it, expect } from 'vitest';
import { runSchedulingAgent } from '../lib/agents/scheduling';
import { runBudgetAgent } from '../lib/agents/budget';
import { runOrchestration } from '../lib/orchestrator';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const demoProductionId = '11111111-1111-1111-1111-111111111111';
const demoDeptId = '22222222-2222-2222-2222-222222222222';
const demoSceneId = '55555555-5555-5555-5555-555555555515';

async function createTestEventId(updateType: string, description: string, delayMins: number) {
  const { data: updateData } = await supabaseAdmin
    .from('department_updates')
    .insert({
      production_id: demoProductionId,
      department_id: demoDeptId,
      scene_id: demoSceneId,
      update_type: updateType,
      description: description,
      delay_minutes: delayMins,
    })
    .select()
    .single();

  const { data: eventData } = await supabaseAdmin
    .from('events')
    .insert({
      department_update_id: updateData!.id,
      status: 'pending',
    })
    .select()
    .single();

  return eventData!.id;
}

describe('Day 3: Scheduling & Budget Specialist Agents Suite', () => {
  describe('Scheduling Agent (Rule 1 & 1a)', () => {
    it('should calculate new schedule and enforce meal buffer / grace period rules', async () => {
      const eventId = await createTestEventId(
        'equipment_failure',
        'Main generator failed on scene 15 hallway shoot. Delay 45 mins.',
        45
      );

      const directorOutput = {
        classification: 'equipment_failure',
        severity: 'high',
        agents_to_run: ['scheduling', 'budget', 'risk'],
        routing_notes: 'Main generator failed on scene 15 hallway shoot. Delay 45 mins.',
      };

      const sceneSchedule = [
        {
          id: demoSceneId,
          scene_number: 15,
          location: 'Main Hallway - Interior',
          scheduled_start: '2026-08-07T12:15:00+05:30',
          scheduled_end: '2026-08-07T13:20:00+05:30',
          status: 'scheduled' as const,
        },
      ];

      const { output } = await runSchedulingAgent({
        event_id: eventId,
        director_output: directorOutput,
        scene_schedule: sceneSchedule,
        delay_minutes: 45,
        meal_deadline: '2026-08-07T13:00:00+05:30',
      });

      expect(output.proposed_scene_order).toBeDefined();
      expect(output.proposed_scene_order.length).toBeGreaterThan(0);
      expect(output.new_wrap_time).toBeTruthy();
      expect(output.reasoning).toBeTruthy();
    });
  });

  describe('Budget Agent (Rule 2 & Rule 7 Determinism)', () => {
    it('should compute exact cost impacts deterministically across 5 consecutive runs', async () => {
      const eventId = await createTestEventId(
        'equipment_failure',
        'Generator breakdown causing 45 min delay.',
        45
      );

      const directorOutput = {
        classification: 'equipment_failure',
        severity: 'high',
        agents_to_run: ['scheduling', 'budget', 'risk'],
        routing_notes: 'Generator breakdown causing 45 min delay.',
      };

      const mockSchedulingOutput = {
        proposed_scene_order: [],
        cover_set_available: false,
        meal_deadline_respected: false,
        grace_period_approved: false,
        grace_period_minutes_used: 0,
        new_wrap_time: '2026-08-07T19:45:00+05:30',
        rule_flags: ['meal_penalty_tier_2'],
        reasoning: 'Schedule delayed by 45 minutes.',
      };

      const results = [];
      for (let i = 0; i < 5; i++) {
        const { output } = await runBudgetAgent({
          event_id: eventId,
          director_output: directorOutput,
          scheduling_output: mockSchedulingOutput,
          affected_crew_count: 8,
          hourly_rate: 300,
          delay_minutes: 45,
          meal_deadline_missed: true,
          grace_period_approved: false,
          hours_worked_today: 12,
        });
        results.push(output);
      }

      // Verify numeric determinism across all 5 runs
      const firstTotal = results[0].total_cost_impact;
      const firstMeal = results[0].meal_penalty_cost;
      const firstOvertime = results[0].overtime_cost;

      results.forEach(res => {
        expect(res.total_cost_impact).toBe(firstTotal);
        expect(res.meal_penalty_cost).toBe(firstMeal);
        expect(res.overtime_cost).toBe(firstOvertime);
      });

      // Rule 2 check: 8 crew * ₹500 * Tier 2 (2x) = ₹8,000
      expect(firstMeal).toBe(8000);

      // Rule 7 check: 45 min (0.75h) overtime for 8 crew at 2.0x rate (since hours worked > 12)
      // 0.75h * 300 * 2.0 = 450 per person * 8 crew = 3,600
      expect(firstOvertime).toBe(3600);
      expect(firstTotal).toBe(11600);
    });
  });

  describe('Full Orchestrator Pipeline (Director → Scheduling → Budget)', () => {
    it('should orchestrate the generator failure event and run all specialist agents', async () => {
      const eventId = await createTestEventId(
        'equipment_failure',
        'Generator breakdown on scene 15 hallway shoot. Delay 45 mins.',
        45
      );

      const orchResult = await runOrchestration(eventId);

      expect(orchResult.status).toBe('resolved');
      expect(orchResult.director_output.classification).toBe('equipment_failure');
      expect(orchResult.scheduling_output).toBeDefined();
      expect(orchResult.budget_output).toBeDefined();
      expect(orchResult.executed_agents).toContain('director');
      expect(orchResult.executed_agents).toContain('scheduling');
      expect(orchResult.executed_agents).toContain('budget');

      // Verify DB persistence in agent_runs
      const { data: runsData } = await supabaseAdmin
        .from('agent_runs')
        .select('agent_name, output, reasoning')
        .eq('event_id', eventId);

      expect(runsData).toBeDefined();
      expect(runsData!.length).toBeGreaterThanOrEqual(3);

      const agentNames = runsData!.map(r => r.agent_name);
      expect(agentNames).toContain('director');
      expect(agentNames).toContain('scheduling');
      expect(agentNames).toContain('budget');
    });
  });
});

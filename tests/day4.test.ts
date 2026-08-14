// tests/day4.test.ts
import { describe, it, expect } from 'vitest';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env.local') });

import { runRiskAgent } from '../lib/agents/risk';
import { verifyPipeline } from '../lib/verification';
import { evaluateDecision } from '../lib/decisionEngine';
import { runOrchestration } from '../lib/orchestrator';
import { supabaseAdmin } from '../lib/supabaseAdmin';

describe('Day 4: Risk Agent, Verification, Decision Engine & Approval Suite', () => {
  const demoProductionId = '11111111-1111-1111-1111-111111111111';
  const demoDeptId = '22222222-2222-2222-2222-222222222222';
  const demoSceneId = '55555555-5555-5555-5555-555555555515';

  it('Risk Agent: should detect turnaround forced-call violation and high scheduling risk', async () => {
    const wrapDate = new Date();
    wrapDate.setHours(19, 30, 0, 0); // 7:30 PM wrap today

    const nextCallDate = new Date(wrapDate);
    nextCallDate.setDate(nextCallDate.getDate() + 1);
    nextCallDate.setHours(7, 0, 0, 0); // 7:00 AM call tomorrow (11.5h rest)

    const result = await runRiskAgent({
      event_id: '00000000-0000-0000-0000-000000000001',
      director_output: {
        classification: 'equipment_failure',
        severity: 'medium',
        agents_to_run: ['scheduling', 'budget', 'risk'],
        routing_notes: 'Generator breakdown on set.',
      },
      scheduling_output: {
        proposed_scene_order: [],
        cover_set_available: false,
        meal_deadline_respected: false,
        grace_period_approved: false,
        grace_period_minutes_used: 0,
        new_wrap_time: wrapDate.toISOString(),
        rule_flags: ['meal_deadline_at_risk'],
        reasoning: 'Reordered scenes pushed wrap time.',
      },
      tomorrows_scheduled_call_time: nextCallDate.toISOString(),
      penalty_count_this_week: 4,
      meal_deadline_missed: true,
    });

    expect(result.output.turnaround_violation).toBe(true);
    expect(result.output.turnaround_shortfall_hours).toBe(0.5);
    expect(result.output.forced_call_recommendation).toContain("push tomorrow's call time back");
    expect(result.output.scheduling_risk_level).toBe('high');
    expect(result.output.rule_flags).toContain('forced_call_violation');
    expect(result.output.rule_flags).toContain('scheduling_risk_high');
  });

  it('Verification Layer: should detect conflicts (budget ceiling, double booking, forced calls)', () => {
    // 1. Budget ceiling violation
    const budgetCeilingCheck = verifyPipeline(
      undefined,
      {
        total_cost_impact: 120000,
        meal_penalty_cost: 4000,
        overtime_cost: 116000,
        cost_breakdown: {} as any,
        rule_flags: [],
        reasoning: 'Excessive overtime.',
      },
      undefined,
      { daily_budget_ceiling: 100000 }
    );
    expect(budgetCeilingCheck.passed).toBe(false);
    expect(budgetCeilingCheck.conflicts[0]).toContain('budget_ceiling_exceeded');

    // 2. Double booking violation
    const now = new Date();
    const doubleBookingCheck = verifyPipeline(
      {
        proposed_scene_order: [
          { id: '1', scene_number: 1, location: 'Int', scheduled_start: now.toISOString(), scheduled_end: new Date(now.getTime() + 3600000).toISOString(), status: 'scheduled' },
          { id: '2', scene_number: 2, location: 'Int', scheduled_start: now.toISOString(), scheduled_end: new Date(now.getTime() + 1800000).toISOString(), status: 'scheduled' },
        ],
        cover_set_available: false,
        meal_deadline_respected: true,
        grace_period_approved: false,
        grace_period_minutes_used: 0,
        new_wrap_time: now.toISOString(),
        rule_flags: [],
        reasoning: '',
      },
      undefined,
      undefined
    );
    expect(doubleBookingCheck.passed).toBe(false);
    expect(doubleBookingCheck.conflicts[0]).toContain('double_booking_detected');
  });

  it('Decision Engine: should drop confidence below threshold when risk and budget penalties apply', () => {
    const verification = verifyPipeline(undefined, undefined, undefined);
    const decision = evaluateDecision(
      {
        total_cost_impact: 40000,
        meal_penalty_cost: 4000,
        overtime_cost: 36000,
        cost_breakdown: {} as any,
        rule_flags: [],
        reasoning: 'Cost impact above 25k threshold.',
      },
      {
        turnaround_violation: true,
        turnaround_shortfall_hours: 0.5,
        forced_call_recommendation: "Push call time back 30 min",
        scheduling_risk_level: 'high',
        scheduling_risk_reason: 'High penalty count',
        actor_availability_flags: [],
        rule_flags: ['forced_call_violation'],
        reasoning: 'Risk high.',
      },
      verification
    );

    expect(decision.confidence).toBeLessThan(0.8);
    expect(decision.auto_apply).toBe(false);
    expect(decision.route_to_approval).toBe(true);
    expect(decision.status).toBe('pending_approval');
  });

  it('End-to-End Orchestrator: should execute full chain (Director->Sched->Budget->Risk->Verify->Decision) and persist to DB', async () => {
    // Insert department update
    const { data: updateData } = await supabaseAdmin
      .from('department_updates')
      .insert({
        production_id: demoProductionId,
        department_id: demoDeptId,
        scene_id: demoSceneId,
        update_type: 'equipment_failure',
        description: 'Generator failure on scene 15 hallway shot. 45 min delay.',
        delay_minutes: 45,
      })
      .select()
      .single();

    // Insert event
    const { data: eventData } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData!.id,
        status: 'pending',
      })
      .select()
      .single();

    // Run Orchestrator
    const result = await runOrchestration(eventData!.id);

    expect(result.status).toBe('resolved');
    expect(result.executed_agents).toEqual(['director', 'scheduling', 'budget', 'risk']);
    expect(result.risk_output).toBeDefined();
    expect(result.verification_result).toBeDefined();
    expect(result.decision_result).toBeDefined();
    expect(result.decision_id).toBeDefined();

    // Verify Decision persisted in Supabase
    const { data: decisionRow } = await supabaseAdmin
      .from('decisions')
      .select('*')
      .eq('id', result.decision_id!)
      .single();

    expect(decisionRow).toBeDefined();
    expect(decisionRow!.status).toBe(result.decision_result!.status);
    expect(Number(decisionRow!.total_cost_impact)).toBe(result.budget_output!.total_cost_impact);
  });
});

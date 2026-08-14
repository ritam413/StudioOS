// lib/orchestrator.ts
// Orchestration function connecting incoming events to specialist agents, verification layer, and decision engine.

import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { runDirectorAgent, DirectorAgentOutput } from '@/lib/agents/director';
import { runSchedulingAgent, SchedulingAgentOutput } from '@/lib/agents/scheduling';
import { runBudgetAgent, BudgetAgentOutput } from '@/lib/agents/budget';
import { runRiskAgent, RiskAgentOutput } from '@/lib/agents/risk';
import { verifyPipeline, VerificationResult } from '@/lib/verification';
import { evaluateDecision, DecisionResult } from '@/lib/decisionEngine';
import { Scene } from '@/lib/agents/rules';

export interface OrchestrationResult {
  event_id: string;
  decision_id?: string;
  status: string;
  director_output: DirectorAgentOutput;
  scheduling_output?: SchedulingAgentOutput;
  budget_output?: BudgetAgentOutput;
  risk_output?: RiskAgentOutput;
  verification_result?: VerificationResult;
  decision_result?: DecisionResult;
  provider_used: string;
  executed_agents: string[];
}

export async function runOrchestration(eventId: string): Promise<OrchestrationResult> {
  console.log(`[Orchestrator] Starting orchestration for event: ${eventId}`);

  // 1. Fetch event and department update details
  const { data: eventData, error: fetchError } = await supabaseAdmin
    .from('events')
    .select(`
      id,
      status,
      department_update_id,
      department_updates:department_update_id (
        id,
        production_id,
        department_id,
        scene_id,
        update_type,
        description,
        delay_minutes
      )
    `)
    .eq('id', eventId)
    .single();

  if (fetchError || !eventData || !eventData.department_updates) {
    throw new Error(`Orchestrator failed to fetch event details for ID ${eventId}: ${fetchError?.message || 'Event not found'}`);
  }

  const deptUpdate: any = eventData.department_updates;

  // Update status to processing
  await supabaseAdmin
    .from('events')
    .update({ status: 'processing' })
    .eq('id', eventId);

  // 2. Fetch context (scene schedule, crew count, call times)
  const { data: sceneRows } = await supabaseAdmin
    .from('scenes')
    .select('id, scene_number, location, scheduled_start, scheduled_end, status')
    .eq('production_id', deptUpdate.production_id)
    .order('scene_number', { ascending: true });

  const sceneSchedule: Scene[] = sceneRows?.map(s => ({
    id: s.id,
    scene_number: s.scene_number,
    location: s.location || 'Interior',
    scheduled_start: s.scheduled_start || new Date().toISOString(),
    scheduled_end: s.scheduled_end || new Date().toISOString(),
    status: s.status as any,
  })) || [];

  const sceneListStrings = sceneSchedule.map(s => `Scene ${s.scene_number} (${s.location}) - ${s.status}`);

  // Fetch crew members for the department
  const { data: crewMembers } = await supabaseAdmin
    .from('crew_members')
    .select('hourly_rate')
    .eq('department_id', deptUpdate.department_id);

  const crewCount = crewMembers?.length || 8;
  const avgHourlyRate = crewMembers && crewMembers.length > 0
    ? Math.round(crewMembers.reduce((acc, c) => acc + Number(c.hourly_rate), 0) / crewMembers.length)
    : 300;

  // Fetch seeded penalty count from production_stats
  const { data: statsRow } = await supabaseAdmin
    .from('production_stats')
    .select('penalty_count_this_week')
    .eq('production_id', deptUpdate.production_id)
    .maybeSingle();

  const penaltyCountThisWeek = statsRow?.penalty_count_this_week ?? 4;

  // 3. Step 1: Invoke Director Agent
  console.log(`[Orchestrator] Step 1: Invoking Director Agent...`);
  const { output: directorOutput, providerUsed } = await runDirectorAgent({
    event_id: eventId,
    update_type: deptUpdate.update_type,
    description: deptUpdate.description || '',
    department_id: deptUpdate.department_id,
    scene_id: deptUpdate.scene_id,
    delay_minutes: deptUpdate.delay_minutes || 0,
    scene_list: sceneListStrings,
  });

  console.log(`[Orchestrator] Director classified event as '${directorOutput.classification}' (${directorOutput.severity}). Agents to run:`, directorOutput.agents_to_run);

  const executedAgents: string[] = ['director'];
  let schedulingOutput: SchedulingAgentOutput | undefined;
  let budgetOutput: BudgetAgentOutput | undefined;
  let riskOutput: RiskAgentOutput | undefined;

  // 4. Step 2: Invoke Scheduling Agent if required
  if (directorOutput.agents_to_run.includes('scheduling')) {
    console.log(`[Orchestrator] Step 2: Invoking Scheduling Agent...`);
    executedAgents.push('scheduling');

    const schedRes = await runSchedulingAgent({
      event_id: eventId,
      director_output: directorOutput,
      scene_schedule: sceneSchedule,
      delay_minutes: deptUpdate.delay_minutes || 0,
    });
    schedulingOutput = schedRes.output;
  }

  // 5. Step 3: Invoke Budget Agent if required
  if (directorOutput.agents_to_run.includes('budget')) {
    console.log(`[Orchestrator] Step 3: Invoking Budget Agent...`);
    executedAgents.push('budget');

    const effectiveSchedOutput: SchedulingAgentOutput = schedulingOutput || {
      proposed_scene_order: sceneSchedule,
      cover_set_available: false,
      meal_deadline_respected: false,
      grace_period_approved: false,
      grace_period_minutes_used: 0,
      new_wrap_time: new Date().toISOString(),
      rule_flags: [],
      reasoning: 'Baseline schedule evaluated for budget impact.',
    };

    const budgetRes = await runBudgetAgent({
      event_id: eventId,
      director_output: directorOutput,
      scheduling_output: effectiveSchedOutput,
      affected_crew_count: crewCount,
      hourly_rate: avgHourlyRate,
      delay_minutes: deptUpdate.delay_minutes || 0,
    });
    budgetOutput = budgetRes.output;
  }

  // 6. Step 4: Invoke Risk Agent if required
  if (directorOutput.agents_to_run.includes('risk')) {
    console.log(`[Orchestrator] Step 4: Invoking Risk Agent...`);
    executedAgents.push('risk');

    const effectiveSchedOutput: SchedulingAgentOutput = schedulingOutput || {
      proposed_scene_order: sceneSchedule,
      cover_set_available: false,
      meal_deadline_respected: false,
      grace_period_approved: false,
      grace_period_minutes_used: 0,
      new_wrap_time: new Date().toISOString(),
      rule_flags: [],
      reasoning: 'Baseline schedule evaluated for risk impact.',
    };

    const riskRes = await runRiskAgent({
      event_id: eventId,
      director_output: directorOutput,
      scheduling_output: effectiveSchedOutput,
      penalty_count_this_week: penaltyCountThisWeek,
    });
    riskOutput = riskRes.output;
  }

  // 7. Step 5: Run Verification Layer
  console.log(`[Orchestrator] Step 5: Running Verification Layer...`);
  const verificationResult = verifyPipeline(
    schedulingOutput,
    budgetOutput,
    riskOutput,
    { daily_budget_ceiling: 100000 }
  );

  // 8. Step 6: Run Decision Engine
  console.log(`[Orchestrator] Step 6: Running Decision Engine...`);
  const decisionResult = evaluateDecision(budgetOutput, riskOutput, verificationResult);

  // 9. Step 7: Persist Decision to Supabase `decisions` table
  console.log(`[Orchestrator] Step 7: Persisting Decision (Status: ${decisionResult.status})...`);
  const { data: decisionRow, error: decisionErr } = await supabaseAdmin
    .from('decisions')
    .insert({
      event_id: eventId,
      recommendation: {
        summary: decisionResult.recommendation_summary,
        proposed_scene_order: schedulingOutput?.proposed_scene_order || [],
        new_wrap_time: schedulingOutput?.new_wrap_time,
        forced_call_recommendation: riskOutput?.forced_call_recommendation,
        director_classification: directorOutput.classification,
        severity: directorOutput.severity,
        cost_breakdown: budgetOutput?.cost_breakdown,
        verification: verificationResult,
        decision: decisionResult,
      },
      total_cost_impact: budgetOutput?.total_cost_impact || 0,
      confidence: decisionResult.confidence,
      auto_applied: decisionResult.auto_apply,
      status: decisionResult.status,
    })
    .select('id')
    .single();

  if (decisionErr) {
    console.error('[Orchestrator] Error inserting decision:', decisionErr);
  }

  // 10. If auto_applied is true, apply proposed scene schedule to scenes table
  if (decisionResult.auto_apply && schedulingOutput?.proposed_scene_order) {
    for (const scene of schedulingOutput.proposed_scene_order) {
      if (scene.id) {
        await supabaseAdmin
          .from('scenes')
          .update({
            scheduled_start: scene.scheduled_start,
            scheduled_end: scene.scheduled_end,
            status: scene.status,
          })
          .eq('id', scene.id);
      }
    }
  }

  // 11. Update event status to resolved
  await supabaseAdmin
    .from('events')
    .update({ status: 'resolved' })
    .eq('id', eventId);

  return {
    event_id: eventId,
    decision_id: decisionRow?.id,
    status: 'resolved',
    director_output: directorOutput,
    scheduling_output: schedulingOutput,
    budget_output: budgetOutput,
    risk_output: riskOutput,
    verification_result: verificationResult,
    decision_result: decisionResult,
    provider_used: providerUsed,
    executed_agents: executedAgents,
  };
}

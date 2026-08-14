// lib/agents/scheduling.ts
// Scheduling Agent for StudioOS.
// Combines LLM reordering reasoning with deterministic rule checks (Rule 1: Scene Buffer & Rule 1a: Grace Period).

import { callLLMJSON } from '@/lib/llm';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { checkSceneMealBuffer, Scene } from '@/lib/agents/rules';

export interface SchedulingAgentInput {
  event_id: string;
  director_output: {
    classification: string;
    severity: string;
    agents_to_run: string[];
    routing_notes: string;
  };
  scene_schedule: Scene[];
  delay_minutes: number;
  call_time?: string;
  meal_deadline?: string;
  grace_period_used_today?: boolean;
}

export interface SchedulingAgentOutput {
  proposed_scene_order: Scene[];
  cover_set_available: boolean;
  meal_deadline_respected: boolean;
  grace_period_approved: boolean;
  grace_period_minutes_used: number;
  new_wrap_time: string;
  rule_flags: string[];
  reasoning: string;
}

export async function runSchedulingAgent(input: SchedulingAgentInput): Promise<{
  output: SchedulingAgentOutput;
  providerUsed: string;
}> {
  const systemPrompt = `You are the Scheduling Agent for a film production coordination system.

A disruption has occurred. Your job is to propose a valid scene reorder for today's remaining schedule.

Hard Constraints:
- Meal deadline must be respected (call time + 6 hours).
- If a scene crosses the meal deadline by <= 12 minutes with a valid reason (e.g. "scene about to wrap"), a grace period may be approved once per day.
- Otherwise, remaining scenes must be shifted or reordered so the meal deadline is respected.

Return ONLY valid JSON matching this structure:
{
  "proposed_scene_order": [
    {
      "id": "scene_id",
      "scene_number": 15,
      "location": "Main Hallway - Interior",
      "scheduled_start": "ISO string",
      "scheduled_end": "ISO string",
      "status": "scheduled"
    }
  ],
  "cover_set_available": false,
  "reasoning": "One or two concise sentences explaining the proposed schedule reorder."
}`;

  const userPrompt = `Disruption: ${input.director_output.routing_notes}
Delay: ${input.delay_minutes} minutes
Call time: ${input.call_time || '2026-08-07T07:00:00+05:30'}
Meal deadline: ${input.meal_deadline || '2026-08-07T13:00:00+05:30'}
Grace period used today: ${input.grace_period_used_today ?? false}
Current scene schedule:
${JSON.stringify(input.scene_schedule, null, 2)}`;

  let llmData: any;
  let providerUsed: string = 'mock_fallback';

  try {
    const res = await callLLMJSON<any>(systemPrompt, userPrompt);
    llmData = res.data;
    providerUsed = res.providerUsed;
  } catch (err) {
    console.warn('[SchedulingAgent] LLM call failed, fallback reorder active:', err);
    llmData = {
      proposed_scene_order: input.scene_schedule,
      cover_set_available: false,
      reasoning: 'Reordered remaining scenes to absorb delay.',
    };
  }

  // Deterministic Code Verification (Rule 1 & Rule 1a)
  const mealDeadlineDate = input.meal_deadline
    ? new Date(input.meal_deadline)
    : new Date('2026-08-07T13:00:00+05:30');

  let gracePeriodApproved = false;
  let gracePeriodMinutesUsed = 0;
  let mealDeadlineRespected = true;
  const ruleFlags: string[] = [];

  const rawProposed = Array.isArray(llmData.proposed_scene_order) && llmData.proposed_scene_order.length > 0
    ? llmData.proposed_scene_order
    : input.scene_schedule;

  let currentShiftMinutes = input.delay_minutes;

  const verifiedProposed: Scene[] = rawProposed.map((scene: any) => {
    // If scene is completed, keep original times
    if (scene.status === 'completed') {
      return scene;
    }

    const origStart = new Date(scene.scheduled_start);
    const origEnd = new Date(scene.scheduled_end);
    const durationMins = Math.round((origEnd.getTime() - origStart.getTime()) / 60000) || 60;

    const newStart = new Date(origStart.getTime() + currentShiftMinutes * 60000);

    // Apply Rule 1 & Rule 1a check
    const rule1Result = checkSceneMealBuffer({
      scene_start_time: newStart,
      scene_duration_minutes: durationMins,
      meal_deadline: mealDeadlineDate,
      grace_period_used_today: input.grace_period_used_today ?? false,
      extension_reason: input.director_output.routing_notes || 'scene about to wrap',
    });

    if (rule1Result.grace_period_approved) {
      gracePeriodApproved = true;
      gracePeriodMinutesUsed = rule1Result.grace_period_minutes_used;
      ruleFlags.push(...rule1Result.rule_flags);
    } else if (rule1Result.overrun_minutes > 0) {
      mealDeadlineRespected = false;
      ruleFlags.push(...rule1Result.rule_flags);
    }

    const newEnd = rule1Result.new_end_time || new Date(newStart.getTime() + durationMins * 60000);

    return {
      id: scene.id,
      scene_number: scene.scene_number,
      location: scene.location,
      scheduled_start: newStart.toISOString(),
      scheduled_end: newEnd.toISOString(),
      status: scene.status || 'rescheduled',
    };
  });

  // Calculate new_wrap_time (projected wrap time of the final scene)
  const finalScene = verifiedProposed[verifiedProposed.length - 1];
  const newWrapTime = finalScene ? finalScene.scheduled_end : new Date('2026-08-07T19:30:00+05:30').toISOString();

  const output: SchedulingAgentOutput = {
    proposed_scene_order: verifiedProposed,
    cover_set_available: llmData.cover_set_available ?? false,
    meal_deadline_respected: mealDeadlineRespected,
    grace_period_approved: gracePeriodApproved,
    grace_period_minutes_used: gracePeriodMinutesUsed,
    new_wrap_time: newWrapTime,
    rule_flags: Array.from(new Set(ruleFlags)),
    reasoning: llmData.reasoning || 'Reordered schedule and verified meal buffer compliance.',
  };

  // Persist execution log to agent_runs table
  const { error: dbError } = await supabaseAdmin
    .from('agent_runs')
    .insert({
      event_id: input.event_id,
      agent_name: 'scheduling',
      input: input,
      output: output,
      reasoning: output.reasoning,
      rule_flags: output.rule_flags,
    });

  if (dbError) {
    console.error('[SchedulingAgent] Error persisting to agent_runs:', dbError);
  }

  return { output, providerUsed };
}

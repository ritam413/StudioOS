// lib/agents/risk.ts
// Risk Agent for StudioOS.
// Evaluates cascading and next-day risks (turnaround time, forced calls, weekly penalty compounding).

import { callLLMJSON } from '@/lib/llm';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { DirectorAgentOutput } from './director';
import { SchedulingAgentOutput } from './scheduling';
import { checkTurnaroundTime, evaluateSchedulingRiskClean } from './rules';

export interface RiskAgentInput {
  event_id: string;
  director_output: DirectorAgentOutput;
  scheduling_output: SchedulingAgentOutput;
  tomorrows_scheduled_call_time?: string; // ISO string
  penalty_count_this_week?: number;
  meal_deadline_missed?: boolean;
}

export interface RiskAgentOutput {
  turnaround_violation: boolean;
  turnaround_shortfall_hours: number;
  forced_call_recommendation: string;
  scheduling_risk_level: 'healthy' | 'warning' | 'high';
  scheduling_risk_reason: string;
  actor_availability_flags: string[];
  rule_flags: string[];
  reasoning: string;
}

export async function runRiskAgent(input: RiskAgentInput): Promise<{
  output: RiskAgentOutput;
  providerUsed: string;
}> {
  // Determine wrap time and tomorrow call time
  const newWrapDate = new Date(input.scheduling_output.new_wrap_time || Date.now());
  
  // Default tomorrow call time to wrap date + 11.5 hours (simulating 7:00 AM next day call after 7:30 PM wrap)
  let tomorrowsCallDate: Date;
  if (input.tomorrows_scheduled_call_time) {
    tomorrowsCallDate = new Date(input.tomorrows_scheduled_call_time);
  } else {
    // Default: Next morning at 07:00 AM
    tomorrowsCallDate = new Date(newWrapDate);
    tomorrowsCallDate.setDate(tomorrowsCallDate.getDate() + 1);
    tomorrowsCallDate.setHours(7, 0, 0, 0);
  }

  // 1. Run Rule 6: Turnaround Time Check
  const turnaroundResult = checkTurnaroundTime({
    todays_new_wrap_time: newWrapDate,
    tomorrows_scheduled_call_time: tomorrowsCallDate,
    standard_turnaround_hours: 12,
  });

  // 2. Run Rule 5: Scheduling Risk Tier
  const isMealMissed = input.meal_deadline_missed ?? !input.scheduling_output.meal_deadline_respected;
  const weeklyPenalties = input.penalty_count_this_week ?? 4; // Seeded default 4
  const riskResult = evaluateSchedulingRiskClean({
    penalty_count_this_week: weeklyPenalties,
    meal_deadline_missed_today: isMealMissed,
  });

  // Combined rule flags
  const combinedRuleFlags = Array.from(
    new Set([...turnaroundResult.rule_flags, ...riskResult.rule_flags, ...input.scheduling_output.rule_flags])
  );

  const rulesOutputJson = JSON.stringify({
    turnaround: turnaroundResult,
    scheduling_risk: riskResult,
    combined_flags: combinedRuleFlags,
  });

  // 3. LLM Prompting
  const systemPrompt = `You are the Risk Agent for a film production coordination system.

Your job is to identify cascading and next-day risks that same-day scheduling and budget analysis might miss:
1. Turnaround & Forced Call Check: Does the proposed wrap time violate the minimum rest window (12 hours) before tomorrow's call time?
2. Systematic Scheduling Risk: Does today's disruption, combined with weekly penalty counts, indicate an unrealistic schedule?
3. Actor Availability: Note any availability or turnaround concerns for cast members.

The mathematical rules engine has already run:
<rules_output>
${rulesOutputJson}
</rules_output>

Reason about the implications for the Producer and summarize the recommended course of action.

Return ONLY valid JSON matching this schema:
{
  "turnaround_violation": boolean,
  "turnaround_shortfall_hours": number,
  "forced_call_recommendation": string,
  "scheduling_risk_level": "healthy" | "warning" | "high",
  "scheduling_risk_reason": string,
  "actor_availability_flags": string[],
  "rule_flags": string[],
  "reasoning": string
}`;

  const userPrompt = `Event Context:
- Disruption classification: ${input.director_output.classification} (${input.director_output.severity})
- Proposed wrap time: ${newWrapDate.toISOString()}
- Tomorrow's scheduled call time: ${tomorrowsCallDate.toISOString()}
- Turnaround hours calculated: ${turnaroundResult.turnaround_hours} hours
- Forced call status: ${turnaroundResult.forced_call ? 'VIOLATION' : 'OK'}
- Shortfall minutes: ${turnaroundResult.shortfall_minutes} minutes
- Weekly meal penalty count: ${riskResult.total_penalties_week}
- Scheduling risk tier: ${riskResult.scheduling_risk_level}`;

  const { data: llmOutput, providerUsed } = await callLLMJSON<RiskAgentOutput>(systemPrompt, userPrompt);

  // Merge deterministic rule outcomes with LLM reasoning to ensure 100% mathematical accuracy
  const finalOutput: RiskAgentOutput = {
    turnaround_violation: turnaroundResult.forced_call,
    turnaround_shortfall_hours: Math.round((turnaroundResult.shortfall_minutes / 60) * 100) / 100,
    forced_call_recommendation: turnaroundResult.recommendation,
    scheduling_risk_level: riskResult.scheduling_risk_level,
    scheduling_risk_reason: llmOutput.scheduling_risk_reason || `Weekly penalty count reached ${riskResult.total_penalties_week}.`,
    actor_availability_flags: Array.isArray(llmOutput.actor_availability_flags) ? llmOutput.actor_availability_flags : [],
    rule_flags: combinedRuleFlags,
    reasoning: llmOutput.reasoning || `Turnaround calculation: ${turnaroundResult.turnaround_hours}h rest available. ${turnaroundResult.recommendation}`,
  };

  // 4. Persist execution log to agent_runs table
  const { error: dbError } = await supabaseAdmin
    .from('agent_runs')
    .insert({
      event_id: input.event_id,
      agent_name: 'risk',
      input: input,
      output: finalOutput,
      reasoning: finalOutput.reasoning,
      rule_flags: finalOutput.rule_flags,
    });

  if (dbError) {
    console.error('[RiskAgent] Error persisting to agent_runs:', dbError);
  }

  return { output: finalOutput, providerUsed };
}

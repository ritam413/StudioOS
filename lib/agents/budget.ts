// lib/agents/budget.ts
// Budget Agent for StudioOS.
// Quantifies cost impacts deterministically using Rule 2 (Meal Penalties) and Rule 7 (Overtime Tiers),
// using LLM strictly for context and plain-language explanation.

import { callLLMJSON } from '@/lib/llm';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { calculateMealPenalty, calculateOvertime } from '@/lib/agents/rules';
import { SchedulingAgentOutput } from './scheduling';

export interface BudgetAgentInput {
  event_id: string;
  director_output: {
    classification: string;
    severity: string;
    agents_to_run: string[];
    routing_notes: string;
  };
  scheduling_output: SchedulingAgentOutput;
  affected_crew_count?: number;
  hourly_rate?: number;
  delay_minutes: number;
  meal_deadline_missed?: boolean;
  grace_period_approved?: boolean;
  hours_worked_today?: number;
}

export interface BudgetAgentOutput {
  meal_penalty_cost: number;
  overtime_cost: number;
  total_cost_impact: number;
  cost_breakdown: {
    meal_penalty_per_person: number;
    penalty_tier: number;
    overtime_breakdown: {
      straight_hours: number;
      time_and_half_hours: number;
      double_time_hours: number;
    };
  };
  rule_flags: string[];
  reasoning: string;
}

export async function runBudgetAgent(input: BudgetAgentInput): Promise<{
  output: BudgetAgentOutput;
  providerUsed: string;
}> {
  const crewCount = input.affected_crew_count ?? 8;
  const hourlyRate = input.hourly_rate ?? 300;
  const flatPenaltyRatePerPerson = 500; // ₹500 per person baseline rate (Rule 2)
  const plannedHoursWorked = input.hours_worked_today ?? 12;

  // 1. Calculate Meal Penalty (Rule 2)
  const mealMissed = input.meal_deadline_missed ?? !input.scheduling_output.meal_deadline_respected;
  const graceApproved = input.grace_period_approved ?? input.scheduling_output.grace_period_approved;

  let mealPenaltyCost = 0;
  let penaltyTier = 0;
  const ruleFlags: string[] = [];

  if (mealMissed && !graceApproved) {
    const mealResult = calculateMealPenalty({
      affected_crew_count: crewCount,
      penalty_rate_per_person: flatPenaltyRatePerPerson,
      overrun_minutes: input.delay_minutes,
    });
    mealPenaltyCost = mealResult.meal_penalty_cost;
    penaltyTier = mealResult.penalty_tier;
    ruleFlags.push(...mealResult.rule_flags);
  }

  // 2. Calculate Overtime Tiers (Rule 7)
  // Calculate difference between extended day hours vs baseline hours
  const extensionHours = input.delay_minutes / 60;
  const totalHoursWorked = plannedHoursWorked + extensionHours;

  const baselineOvertime = calculateOvertime({
    hours_worked: plannedHoursWorked,
    hourly_rate: hourlyRate,
  });

  const extendedOvertime = calculateOvertime({
    hours_worked: totalHoursWorked,
    hourly_rate: hourlyRate,
  });

  // Overtime cost impact is the additional pay for the delayed hours for the affected crew
  const additionalPayPerPerson = Math.max(0, extendedOvertime.total_pay - baselineOvertime.total_pay);
  const totalOvertimeCost = Math.round(additionalPayPerPerson * crewCount);

  ruleFlags.push(...extendedOvertime.rule_flags);

  const totalCostImpact = mealPenaltyCost + totalOvertimeCost;

  const rulesOutputJson = {
    meal_penalty_cost: mealPenaltyCost,
    overtime_cost: totalOvertimeCost,
    total_cost_impact: totalCostImpact,
    penalty_tier: penaltyTier,
    affected_crew_count: crewCount,
    hourly_rate: hourlyRate,
    overtime_breakdown: {
      straight_hours: extendedOvertime.straight_hours,
      time_and_half_hours: extendedOvertime.time_and_half_hours,
      double_time_hours: extendedOvertime.double_time_hours,
    },
  };

  // 3. Invoke LLM for Plain-Language Cost Explanation
  const systemPrompt = `You are the Budget Agent for a film production coordination system.

The financial formulas for this scenario have ALREADY been computed by the rules engine:
<rules_output>
${JSON.stringify(rulesOutputJson, null, 2)}
</rules_output>

Your job is to:
1. Verify the numbers look coherent.
2. Write a clear, plain-language explanation of what these costs mean in context.
3. Identify the largest cost driver.

Do NOT recalculate or change the numbers. The numbers in rules_output are authoritative.
Return valid JSON matching this format:
{
  "reasoning": "Plain language explanation of total cost impact ₹${totalCostImpact} for ${crewCount} crew members."
}`;

  const userPrompt = `Disruption: ${input.director_output.routing_notes}
Delay: ${input.delay_minutes} minutes
Affected Department Crew Count: ${crewCount}
Base Hourly Rate: ₹${hourlyRate}/hr
Meal Deadline Missed: ${mealMissed}
Grace Period Approved: ${graceApproved}`;

  let reasoningText = `Total cost impact of ₹${totalCostImpact.toLocaleString()} (Meal Penalties: ₹${mealPenaltyCost.toLocaleString()}, Overtime: ₹${totalOvertimeCost.toLocaleString()}) for ${crewCount} crew members.`;
  let providerUsed = 'mock_fallback';

  try {
    const res = await callLLMJSON<{ reasoning: string }>(systemPrompt, userPrompt);
    reasoningText = res.data.reasoning || reasoningText;
    providerUsed = res.providerUsed;
  } catch (err) {
    console.warn('[BudgetAgent] LLM call failed, using deterministic cost explanation:', err);
  }

  const output: BudgetAgentOutput = {
    meal_penalty_cost: mealPenaltyCost,
    overtime_cost: totalOvertimeCost,
    total_cost_impact: totalCostImpact,
    cost_breakdown: {
      meal_penalty_per_person: mealPenaltyCost > 0 ? flatPenaltyRatePerPerson * (penaltyTier || 1) : 0,
      penalty_tier: penaltyTier,
      overtime_breakdown: {
        straight_hours: extendedOvertime.straight_hours,
        time_and_half_hours: extendedOvertime.time_and_half_hours,
        double_time_hours: extendedOvertime.double_time_hours,
      },
    },
    rule_flags: Array.from(new Set(ruleFlags)),
    reasoning: reasoningText,
  };

  // Persist execution log to agent_runs table in Supabase
  const { error: dbError } = await supabaseAdmin
    .from('agent_runs')
    .insert({
      event_id: input.event_id,
      agent_name: 'budget',
      input: input,
      output: output,
      reasoning: output.reasoning,
      rule_flags: output.rule_flags,
    });

  if (dbError) {
    console.error('[BudgetAgent] Error persisting to agent_runs:', dbError);
  }

  return { output, providerUsed };
}

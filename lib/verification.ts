// lib/verification.ts
// Deterministic Verification Layer for StudioOS.
// Validates agent outputs for internal consistency and safety constraints before decision routing.

import { SchedulingAgentOutput } from './agents/scheduling';
import { BudgetAgentOutput } from './agents/budget';
import { RiskAgentOutput } from './agents/risk';

export interface ProductionConstraints {
  daily_budget_ceiling?: number; // e.g. ₹100,000
}

export interface VerificationResult {
  passed: boolean;
  conflicts: string[];
  blocks_auto_apply: boolean;
  verification_notes: string;
}

export function verifyPipeline(
  schedulingOutput?: SchedulingAgentOutput,
  budgetOutput?: BudgetAgentOutput,
  riskOutput?: RiskAgentOutput,
  constraints?: ProductionConstraints
): VerificationResult {
  const conflicts: string[] = [];
  const dailyCeiling = constraints?.daily_budget_ceiling ?? 100000; // ₹100,000 default ceiling

  // 1. Double-booking check across proposed scenes
  if (schedulingOutput?.proposed_scene_order) {
    const scenes = schedulingOutput.proposed_scene_order;
    for (let i = 0; i < scenes.length; i++) {
      for (let j = i + 1; j < scenes.length; j++) {
        const startA = new Date(scenes[i].scheduled_start).getTime();
        const endA = new Date(scenes[i].scheduled_end).getTime();
        const startB = new Date(scenes[j].scheduled_start).getTime();
        const endB = new Date(scenes[j].scheduled_end).getTime();

        if (startA < endB && startB < endA) {
          conflicts.push(`double_booking_detected: Scene ${scenes[i].scene_number} overlaps with Scene ${scenes[j].scene_number}`);
          break;
        }
      }
    }
  }

  // 2. Budget ceiling check
  if (budgetOutput && budgetOutput.total_cost_impact > dailyCeiling) {
    conflicts.push(`budget_ceiling_exceeded: Total cost ₹${budgetOutput.total_cost_impact} exceeds ceiling ₹${dailyCeiling}`);
  }

  // 3. Forced call unresolved check
  if (riskOutput?.turnaround_violation) {
    // If turnaround violation was flagged by risk agent, verification flags it for Producer review
    conflicts.push('forced_call_unresolved: Turnaround shortfall requires call-time adjustment approval');
  }

  const passed = conflicts.length === 0;
  const blocks_auto_apply = conflicts.length > 0;
  const verification_notes = passed
    ? 'All internal consistency and budget ceiling checks passed.'
    : `Verification flagged ${conflicts.length} issue(s): ${conflicts.join('; ')}`;

  return {
    passed,
    conflicts,
    blocks_auto_apply,
    verification_notes,
  };
}

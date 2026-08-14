// lib/decisionEngine.ts
// Deterministic Decision Engine for StudioOS.
// Applies confidence scoring to decide whether recommendations are auto-applied or routed for Producer approval.

import { BudgetAgentOutput } from './agents/budget';
import { RiskAgentOutput } from './agents/risk';
import { VerificationResult } from './verification';

export interface DecisionResult {
  confidence: number;
  auto_apply: boolean;
  route_to_approval: boolean;
  status: 'auto_applied' | 'pending_approval';
  reason: string;
  recommendation_summary: string;
}

export function evaluateDecision(
  budgetOutput?: BudgetAgentOutput,
  riskOutput?: RiskAgentOutput,
  verificationResult?: VerificationResult
): DecisionResult {
  let confidence = 1.0;

  // Deduction 1: Turnaround violation
  if (riskOutput?.turnaround_violation) {
    confidence -= 0.3;
  }

  // Deduction 2: Scheduling risk tier
  if (riskOutput?.scheduling_risk_level === 'high') {
    confidence -= 0.2;
  } else if (riskOutput?.scheduling_risk_level === 'warning') {
    confidence -= 0.1;
  }

  // Deduction 3: Cost impact (> ₹5,000)
  if (budgetOutput && budgetOutput.total_cost_impact > 5000) {
    confidence -= 0.2;
  } else if (budgetOutput && budgetOutput.total_cost_impact > 0) {
    confidence -= 0.1;
  }

  // Deduction 4: Verification failed
  if (verificationResult && !verificationResult.passed) {
    confidence -= 0.2;
  }

  // Clamp confidence between 0 and 1.0
  confidence = Math.max(0, Math.min(1.0, Math.round(confidence * 100) / 100));

  const AUTO_APPLY_THRESHOLD = 0.95;
  const blocksAutoApply = verificationResult?.blocks_auto_apply ?? false;
  const auto_apply = confidence >= AUTO_APPLY_THRESHOLD && !blocksAutoApply;
  const route_to_approval = !auto_apply;
  const status: 'auto_applied' | 'pending_approval' = auto_apply ? 'auto_applied' : 'pending_approval';

  // Construct clear reason
  const reasons: string[] = [];
  if (riskOutput?.turnaround_violation) {
    reasons.push('Turnaround violation flagged (-0.30)');
  }
  if (riskOutput?.scheduling_risk_level === 'high') {
    reasons.push('High scheduling risk tier (-0.20)');
  }
  if (budgetOutput && budgetOutput.total_cost_impact > 25000) {
    reasons.push(`High cost impact ₹${budgetOutput.total_cost_impact} > ₹25,000 (-0.20)`);
  }
  if (verificationResult && !verificationResult.passed) {
    reasons.push(`Verification conflicts: ${verificationResult.conflicts.length} issue(s) (-0.20)`);
  }

  const reasonText = auto_apply
    ? `Confidence score ${confidence} meets threshold (>= ${AUTO_APPLY_THRESHOLD}). Auto-applying recommendation.`
    : `Confidence score ${confidence} below auto-apply threshold (${AUTO_APPLY_THRESHOLD}). Routed to Producer for approval. Reasons: ${reasons.join(', ')}.`;

  const recommendation_summary = `Recommendation: Reorder scenes to absorb delay. Total cost impact: ₹${budgetOutput?.total_cost_impact || 0}. ${riskOutput?.forced_call_recommendation || 'No call adjustment necessary.'}`;

  return {
    confidence,
    auto_apply,
    route_to_approval,
    status,
    reason: reasonText,
    recommendation_summary,
  };
}

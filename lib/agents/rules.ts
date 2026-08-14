// lib/agents/rules.ts
// Deterministic domain rules for StudioOS.
// All calculations are done in Indian Rupees (₹).

export interface Scene {
  id: string;
  scene_number: number;
  location: string;
  scheduled_start: string; // ISO string
  scheduled_end: string;   // ISO string
  status: 'scheduled' | 'in_progress' | 'completed' | 'rescheduled';
}

// ==========================================
// RULE 1 & 1a: Buffer Between Scenes & Grace Period
// ==========================================

export interface Rule1Input {
  scene_start_time: Date;
  scene_duration_minutes: number;
  meal_deadline: Date; // Call time + 6 hours
  grace_period_used_today: boolean;
  extension_reason?: string;
}

export interface Rule1Output {
  projected_end: Date;
  overrun_minutes: number;
  buffer_needed_minutes: number;
  action: 'no change needed' | 'shift scene_start_time earlier' | 'shorten scene_duration' | 'insert meal break and resume' | 'grace period approved';
  grace_period_approved: boolean;
  grace_period_minutes_used: number;
  new_start_time: Date;
  new_duration_minutes: number;
  new_end_time: Date;
  rule_flags: string[];
}

const VALID_GRACE_REASONS = [
  'scene about to wrap',
  'scene setup nearly complete',
  'weather/safety makes stopping impractical',
  'Tier 1 — scene about to wrap',
  'Tier 2 — scene setup nearly complete',
  'Tier 3 — weather/safety makes stopping impractical'
];

export function checkSceneMealBuffer(input: Rule1Input): Rule1Output {
  const projected_end = new Date(input.scene_start_time.getTime() + input.scene_duration_minutes * 60000);
  const overrun_minutes = Math.max(0, Math.round((projected_end.getTime() - input.meal_deadline.getTime()) / 60000));

  const output: Rule1Output = {
    projected_end,
    overrun_minutes,
    buffer_needed_minutes: 0,
    action: 'no change needed',
    grace_period_approved: false,
    grace_period_minutes_used: 0,
    new_start_time: input.scene_start_time,
    new_duration_minutes: input.scene_duration_minutes,
    new_end_time: projected_end,
    rule_flags: []
  };

  if (overrun_minutes === 0) {
    return output;
  }

  // Check Rule 1a: Grace Period Usage
  const isReasonValid = input.extension_reason && VALID_GRACE_REASONS.some(reason => 
    input.extension_reason!.toLowerCase().includes(reason.toLowerCase())
  );

  if (!input.grace_period_used_today && isReasonValid && overrun_minutes <= 12) {
    output.grace_period_approved = true;
    output.grace_period_minutes_used = overrun_minutes;
    output.action = 'grace period approved';
    output.rule_flags.push('grace_period_approved');
    return output;
  }

  if (input.grace_period_used_today && overrun_minutes <= 12 && isReasonValid) {
    output.rule_flags.push('grace_period_denied_already_used');
  }

  // If grace period is not applicable, Rule 1 dictates shift or split
  output.buffer_needed_minutes = overrun_minutes;
  output.action = 'shift scene_start_time earlier'; // Default recommendation
  
  // Shift option:
  const shifted_start = new Date(input.scene_start_time.getTime() - overrun_minutes * 60000);
  output.new_start_time = shifted_start;
  output.new_end_time = input.meal_deadline;
  output.rule_flags.push('meal_deadline_at_risk');

  return output;
}

// ==========================================
// RULE 2: Meal Penalty Cost Accumulation
// ==========================================

export interface Rule2Input {
  affected_crew_count: number;
  penalty_rate_per_person: number; // e.g., ₹500
  overrun_minutes: number;
}

export interface Rule2Output {
  meal_penalty_cost: number;
  penalty_tier: number;
  rule_flags: string[];
}

export function calculateMealPenalty(input: Rule2Input): Rule2Output {
  const { affected_crew_count, penalty_rate_per_person, overrun_minutes } = input;
  
  if (overrun_minutes <= 0) {
    return { meal_penalty_cost: 0, penalty_tier: 0, rule_flags: [] };
  }

  // Tiers based on overrun duration
  // Tier 1: 0-30 mins, Tier 2: 30-60 mins, Tier 3: 60+ mins
  let tier_multiplier = 1;
  let penalty_tier = 1;
  
  if (overrun_minutes > 60) {
    tier_multiplier = 3;
    penalty_tier = 3;
  } else if (overrun_minutes > 30) {
    tier_multiplier = 2;
    penalty_tier = 2;
  }

  const meal_penalty_cost = affected_crew_count * penalty_rate_per_person * tier_multiplier;
  
  return {
    meal_penalty_cost,
    penalty_tier,
    rule_flags: [`meal_penalty_tier_${penalty_tier}`]
  };
}

// ==========================================
// RULE 6: Turnaround Time
// ==========================================

export interface Rule6Input {
  todays_new_wrap_time: Date;
  tomorrows_scheduled_call_time: Date;
  standard_turnaround_hours?: number; // Default 12
}

export interface Rule6Output {
  turnaround_hours: number;
  forced_call: boolean;
  shortfall_minutes: number;
  recommendation: string;
  rule_flags: string[];
}

export function checkTurnaroundTime(input: Rule6Input): Rule6Output {
  const standard_hours = input.standard_turnaround_hours || 12;
  const turnaround_ms = input.tomorrows_scheduled_call_time.getTime() - input.todays_new_wrap_time.getTime();
  const turnaround_hours = turnaround_ms / 3600000;

  const output: Rule6Output = {
    turnaround_hours: Math.round(turnaround_hours * 100) / 100,
    forced_call: false,
    shortfall_minutes: 0,
    recommendation: 'no action needed',
    rule_flags: []
  };

  if (turnaround_hours < standard_hours) {
    output.forced_call = true;
    const shortfall_ms = (standard_hours * 3600000) - turnaround_ms;
    output.shortfall_minutes = Math.round(shortfall_ms / 60000);
    output.recommendation = `push tomorrow's call time back by ${output.shortfall_minutes} minutes to avoid forced-call penalty`;
    output.rule_flags.push('forced_call_violation');
  }

  return output;
}

// ==========================================
// RULE 5: Meal Penalties Indicate Scheduling Risk
// ==========================================

export interface Rule5Input {
  penalty_count_this_week: number; // Seeded value
  meal_deadline_missed_today: boolean;
}

export interface Rule5Output {
  total_penalties_week: number;
  scheduling_risk_level: 'healthy' | 'warning' | 'high';
  rule_flags: string[];
}

export function evaluateSchedulingRisk(input: Rule5Input): Rule5Output {
  const total_penalties = input.penalty_count_this_week + (input.meal_deadline_missed_today ? 1 : 0);
  
  let risk_level: 'healthy' | 'warning' | 'high' = 'healthy';
  const rule_flags: string[] = [];

  if (total_penalties >= 3) {
    risk_level = 'high';
    rule_flags.push('scheduling_risk_high');
  } else if (total_penalties >= 1) {
    risk_level = 'warning';
    rule_flags.push('scheduling_risk_warning');
  }

  return {
    total_penalties_week: total_penalties,
    risk_level,
    rule_flags
  } as unknown as Rule5Output; // Cast for compatibility with schema requirements
}

// Helper alignment for schema naming conventions:
export function evaluateSchedulingRiskClean(input: Rule5Input) {
  const result = evaluateSchedulingRisk(input);
  return {
    total_penalties_week: result.total_penalties_week,
    scheduling_risk_level: (result as any).risk_level as 'healthy' | 'warning' | 'high',
    rule_flags: result.rule_flags
  };
}

// ==========================================
// RULE 7: Overtime Tiers
// ==========================================

export interface Rule7Input {
  hours_worked: number;
  hourly_rate: number;
}

export interface Rule7Output {
  total_pay: number;
  straight_hours: number;
  time_and_half_hours: number;
  double_time_hours: number;
  rule_flags: string[];
}

export function calculateOvertime(input: Rule7Input): Rule7Output {
  const { hours_worked, hourly_rate } = input;
  
  const straight_hours = Math.min(hours_worked, 8);
  const time_and_half_hours = Math.max(0, Math.min(hours_worked, 12) - 8);
  const double_time_hours = Math.max(0, hours_worked - 12);

  const total_pay = (straight_hours * hourly_rate)
                  + (time_and_half_hours * hourly_rate * 1.5)
                  + (double_time_hours * hourly_rate * 2);

  const rule_flags: string[] = [];
  if (double_time_hours > 0) {
    rule_flags.push('double_time_triggered');
  } else if (time_and_half_hours > 0) {
    rule_flags.push('overtime_triggered');
  }

  return {
    total_pay: Math.round(total_pay * 100) / 100,
    straight_hours: Math.round(straight_hours * 100) / 100,
    time_and_half_hours: Math.round(time_and_half_hours * 100) / 100,
    double_time_hours: Math.round(double_time_hours * 100) / 100,
    rule_flags
  };
}

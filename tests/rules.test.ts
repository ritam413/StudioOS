// tests/rules.test.ts
import { describe, it, expect } from 'vitest';
import {
  checkSceneMealBuffer,
  calculateMealPenalty,
  checkTurnaroundTime,
  evaluateSchedulingRisk,
  calculateOvertime,
} from '../lib/agents/rules';

describe('Codified Domain Rules Suite', () => {
  describe('Rule 1 & 1a: Meal Buffer & Grace Period', () => {
    it('should return no change needed when scene finishes before meal deadline', () => {
      const callTime = new Date('2026-08-07T07:00:00Z');
      const mealDeadline = new Date(callTime.getTime() + 6 * 3600000); // 13:00:00Z
      const sceneStart = new Date('2026-08-07T12:00:00Z');

      const result = checkSceneMealBuffer({
        scene_start_time: sceneStart,
        scene_duration_minutes: 45, // Ends at 12:45:00Z
        meal_deadline: mealDeadline,
        grace_period_used_today: false,
      });

      expect(result.overrun_minutes).toBe(0);
      expect(result.action).toBe('no change needed');
      expect(result.grace_period_approved).toBe(false);
    });

    it('should approve grace period for minor overrun <= 12m with valid reason', () => {
      const callTime = new Date('2026-08-07T07:00:00Z');
      const mealDeadline = new Date(callTime.getTime() + 6 * 3600000); // 13:00:00Z
      const sceneStart = new Date('2026-08-07T12:30:00Z');

      const result = checkSceneMealBuffer({
        scene_start_time: sceneStart,
        scene_duration_minutes: 40, // Ends 13:10:00Z (10 min overrun)
        meal_deadline: mealDeadline,
        grace_period_used_today: false,
        extension_reason: 'scene about to wrap',
      });

      expect(result.overrun_minutes).toBe(10);
      expect(result.grace_period_approved).toBe(true);
      expect(result.grace_period_minutes_used).toBe(10);
      expect(result.rule_flags).toContain('grace_period_approved');
    });

    it('should deny grace period if already used today', () => {
      const callTime = new Date('2026-08-07T07:00:00Z');
      const mealDeadline = new Date(callTime.getTime() + 6 * 3600000);
      const sceneStart = new Date('2026-08-07T12:30:00Z');

      const result = checkSceneMealBuffer({
        scene_start_time: sceneStart,
        scene_duration_minutes: 40,
        meal_deadline: mealDeadline,
        grace_period_used_today: true,
        extension_reason: 'scene about to wrap',
      });

      expect(result.grace_period_approved).toBe(false);
      expect(result.rule_flags).toContain('grace_period_denied_already_used');
      expect(result.action).toBe('shift scene_start_time earlier');
    });
  });

  describe('Rule 2: Meal Penalty Cost Accumulation', () => {
    it('should calculate Tier 1 meal penalty for overrun <= 30 mins', () => {
      const result = calculateMealPenalty({
        affected_crew_count: 8,
        penalty_rate_per_person: 500,
        overrun_minutes: 20,
      });

      expect(result.penalty_tier).toBe(1);
      expect(result.meal_penalty_cost).toBe(8 * 500 * 1); // 4000
      expect(result.rule_flags).toContain('meal_penalty_tier_1');
    });

    it('should calculate Tier 2 meal penalty for overrun 31-60 mins', () => {
      const result = calculateMealPenalty({
        affected_crew_count: 8,
        penalty_rate_per_person: 500,
        overrun_minutes: 45,
      });

      expect(result.penalty_tier).toBe(2);
      expect(result.meal_penalty_cost).toBe(8 * 500 * 2); // 8000
      expect(result.rule_flags).toContain('meal_penalty_tier_2');
    });

    it('should calculate Tier 3 meal penalty for overrun > 60 mins', () => {
      const result = calculateMealPenalty({
        affected_crew_count: 8,
        penalty_rate_per_person: 500,
        overrun_minutes: 75,
      });

      expect(result.penalty_tier).toBe(3);
      expect(result.meal_penalty_cost).toBe(8 * 500 * 3); // 12000
      expect(result.rule_flags).toContain('meal_penalty_tier_3');
    });
  });

  describe('Rule 6: Turnaround Time', () => {
    it('should pass when turnaround is at least 12 hours', () => {
      const wrapTime = new Date('2026-08-07T19:00:00Z');
      const nextCall = new Date('2026-08-08T07:00:00Z'); // 12h turnaround

      const result = checkTurnaroundTime({
        todays_new_wrap_time: wrapTime,
        tomorrows_scheduled_call_time: nextCall,
      });

      expect(result.turnaround_hours).toBe(12);
      expect(result.forced_call).toBe(false);
      expect(result.shortfall_minutes).toBe(0);
    });

    it('should flag forced call violation when turnaround < 12 hours', () => {
      const wrapTime = new Date('2026-08-07T20:30:00Z');
      const nextCall = new Date('2026-08-08T07:00:00Z'); // 10.5h turnaround (90 min shortfall)

      const result = checkTurnaroundTime({
        todays_new_wrap_time: wrapTime,
        tomorrows_scheduled_call_time: nextCall,
      });

      expect(result.turnaround_hours).toBe(10.5);
      expect(result.forced_call).toBe(true);
      expect(result.shortfall_minutes).toBe(90);
      expect(result.rule_flags).toContain('forced_call_violation');
    });
  });

  describe('Rule 5: Scheduling Risk Assessment', () => {
    it('should return healthy risk for < 1 penalty', () => {
      const result = evaluateSchedulingRisk({
        penalty_count_this_week: 0,
        meal_deadline_missed_today: false,
      });

      expect(result.total_penalties_week).toBe(0);
      expect((result as any).risk_level || (result as any).scheduling_risk_level).toBe('healthy');
    });

    it('should return high risk for >= 3 penalties', () => {
      const result = evaluateSchedulingRisk({
        penalty_count_this_week: 2,
        meal_deadline_missed_today: true,
      });

      expect(result.total_penalties_week).toBe(3);
      expect(result.rule_flags).toContain('scheduling_risk_high');
    });
  });

  describe('Rule 7: Overtime Tiers', () => {
    it('should calculate straight pay for 8 hours or less', () => {
      const result = calculateOvertime({
        hours_worked: 8,
        hourly_rate: 300,
      });

      expect(result.straight_hours).toBe(8);
      expect(result.time_and_half_hours).toBe(0);
      expect(result.double_time_hours).toBe(0);
      expect(result.total_pay).toBe(2400); // 8 * 300
    });

    it('should calculate 1.5x pay for hours 8-12', () => {
      const result = calculateOvertime({
        hours_worked: 10,
        hourly_rate: 300,
      });

      expect(result.straight_hours).toBe(8);
      expect(result.time_and_half_hours).toBe(2);
      expect(result.double_time_hours).toBe(0);
      expect(result.total_pay).toBe(8 * 300 + 2 * 300 * 1.5); // 2400 + 900 = 3300
      expect(result.rule_flags).toContain('overtime_triggered');
    });

    it('should calculate 2.0x pay for hours over 12', () => {
      const result = calculateOvertime({
        hours_worked: 14,
        hourly_rate: 300,
      });

      expect(result.straight_hours).toBe(8);
      expect(result.time_and_half_hours).toBe(4);
      expect(result.double_time_hours).toBe(2);
      expect(result.total_pay).toBe(8 * 300 + 4 * 300 * 1.5 + 2 * 300 * 2.0); // 2400 + 1800 + 1200 = 5400
      expect(result.rule_flags).toContain('double_time_triggered');
    });
  });
});

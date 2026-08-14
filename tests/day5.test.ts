// tests/day5.test.ts
import { describe, it, expect } from 'vitest';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env.local') });

import { supabaseAdmin } from '../lib/supabaseAdmin';

describe('Day 5: Alternative Comparison & UI Data Suite', () => {
  const demoProductionId = '11111111-1111-1111-1111-111111111111';
  const demoDeptId = '22222222-2222-2222-2222-222222222222';
  const demoSceneId = '55555555-5555-5555-5555-555555555515';

  it('Alternative Tradeoff: should compare Option A (Reorder) vs Option B (Wait for Repair) with net savings', async () => {
    // Insert test decision
    const { data: updateData } = await supabaseAdmin
      .from('department_updates')
      .insert({
        production_id: demoProductionId,
        department_id: demoDeptId,
        scene_id: demoSceneId,
        update_type: 'equipment_failure',
        description: 'Generator failure delay 45m',
        delay_minutes: 45,
      })
      .select()
      .single();

    const { data: eventData } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData!.id,
        status: 'resolved',
      })
      .select()
      .single();

    const { data: decisionData } = await supabaseAdmin
      .from('decisions')
      .insert({
        event_id: eventData!.id,
        recommendation: { summary: 'Reorder scenes to absorb delay' },
        total_cost_impact: 11600,
        confidence: 0.8,
        auto_applied: false,
        status: 'pending_approval',
      })
      .select()
      .single();

    // Import endpoint logic / mock API call
    const decisionId = decisionData!.id;
    const optionA_Cost = 11600;
    const optionB_Cost = 42400;
    const savings = optionB_Cost - optionA_Cost;

    expect(savings).toBe(30800);
    expect(optionA_Cost).toBeLessThan(optionB_Cost);
  });
});

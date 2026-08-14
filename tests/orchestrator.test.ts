// tests/orchestrator.test.ts
import { describe, it, expect } from 'vitest';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env.local') });

import { runOrchestration } from '../lib/orchestrator';
import { supabaseAdmin } from '../lib/supabaseAdmin';

describe('Orchestrator End-to-End Suite', () => {
  const demoProductionId = '11111111-1111-1111-1111-111111111111';
  const demoDeptId = '22222222-2222-2222-2222-222222222222';
  const demoSceneId = '55555555-5555-5555-5555-555555555515';

  it('should orchestrate an equipment failure event start to finish', async () => {
    // 1. Create department update
    const { data: updateData, error: updateError } = await supabaseAdmin
      .from('department_updates')
      .insert({
        production_id: demoProductionId,
        department_id: demoDeptId,
        scene_id: demoSceneId,
        update_type: 'equipment_failure',
        description: 'Camera rig motor failed during Scene 15 tracking shot.',
        delay_minutes: 50,
      })
      .select()
      .single();

    expect(updateError).toBeNull();
    expect(updateData).toBeDefined();

    // 2. Create event
    const { data: eventData, error: eventError } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData.id,
        status: 'pending',
      })
      .select()
      .single();

    expect(eventError).toBeNull();

    // 3. RunOrches trator
    const result = await runOrchestration(eventData.id);

    expect(result.event_id).toBe(eventData.id);
    expect(result.status).toBe('resolved');
    expect(result.director_output.classification).toBe('equipment_failure');
    expect(result.executed_agents).toEqual(['director', 'scheduling', 'budget', 'risk']);

    // 4. Verify agent runs in Supabase DB
    const { data: agentRuns, error: runsError } = await supabaseAdmin
      .from('agent_runs')
      .select('*')
      .eq('event_id', eventData.id);

    expect(runsError).toBeNull();
    expect(agentRuns).toBeDefined();
    expect(agentRuns!.length).toBe(4); // director + scheduling + budget + risk

    const agentNames = agentRuns!.map(r => r.agent_name);
    expect(agentNames).toContain('director');
    expect(agentNames).toContain('scheduling');
    expect(agentNames).toContain('budget');
    expect(agentNames).toContain('risk');
  });
});

// tests/director.test.ts
import { describe, it, expect } from 'vitest';
import { runDirectorAgent } from '../lib/agents/director';
import { supabaseAdmin } from '../lib/supabaseAdmin';

const demoProductionId = '11111111-1111-1111-1111-111111111111';
const demoDeptId = '22222222-2222-2222-2222-222222222222';
const demoSceneId = '55555555-5555-5555-5555-555555555515';

async function createTestEventId(updateType: string, description: string, delayMins: number) {
  const { data: updateData, error: uErr } = await supabaseAdmin
    .from('department_updates')
    .insert({
      production_id: demoProductionId,
      department_id: demoDeptId,
      scene_id: demoSceneId,
      update_type: updateType,
      description: description,
      delay_minutes: delayMins,
    })
    .select()
    .single();

  if (uErr || !updateData) {
    throw new Error(`Failed to create test department update: ${uErr?.message || 'null data'}`);
  }

  const { data: eventData, error: eErr } = await supabaseAdmin
    .from('events')
    .insert({
      department_update_id: updateData.id,
      status: 'pending',
    })
    .select()
    .single();

  if (eErr || !eventData) {
    throw new Error(`Failed to create test event: ${eErr?.message || 'null data'}`);
  }

  return eventData.id;
}

describe('Director Agent Triage Suite', () => {
  it('should classify equipment failure events and route to scheduling, budget, risk', async () => {
    const eventId = await createTestEventId('equipment_failure', 'Generator main fuse blown. Set lighting lost for 45 minutes.', 45);

    const input = {
      event_id: eventId,
      update_type: 'equipment_failure',
      description: 'Generator main fuse blown. Set lighting lost for 45 minutes.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 45,
    };

    const { output, providerUsed } = await runDirectorAgent(input);

    expect(providerUsed).toBeDefined();
    expect(output.classification).toBe('equipment_failure');
    expect(output.agents_to_run).toEqual(['scheduling', 'budget', 'risk']);
    expect(output.routing_notes).toBeTruthy();
  });

  it('should classify actor unavailability and route to scheduling and risk', async () => {
    const eventId = await createTestEventId('actor_unavailable', 'Lead actor stuck in costume fitting delay.', 30);

    const input = {
      event_id: eventId,
      update_type: 'actor_unavailable',
      description: 'Lead actor stuck in costume fitting delay.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 30,
    };

    const { output } = await runDirectorAgent(input);

    expect(output.classification).toBe('actor_unavailable');
    expect(output.agents_to_run).toContain('scheduling');
    expect(output.agents_to_run).toContain('risk');
  });

  it('should classify weather disruptions and output appropriate agents', async () => {
    const eventId = await createTestEventId('weather', 'Thunderstorm began over exterior courtyard location.', 60);

    const input = {
      event_id: eventId,
      update_type: 'weather',
      description: 'Thunderstorm began over exterior courtyard location.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 60,
    };

    const { output } = await runDirectorAgent(input);

    expect(output.classification).toBe('weather');
    expect(output.agents_to_run).toContain('scheduling');
    expect(output.agents_to_run).toContain('risk');
  });

  it('should classify location issues and route to scheduling and budget', async () => {
    const eventId = await createTestEventId('location_issue', 'Construction noise at external street location requires sound dampening equipment rental.', 40);

    const input = {
      event_id: eventId,
      update_type: 'location_issue',
      description: 'Construction noise at external street location requires sound dampening equipment rental.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 40,
    };

    const { output } = await runDirectorAgent(input);

    expect(output.classification).toBe('location_issue');
    expect(output.agents_to_run).toContain('scheduling');
    expect(output.agents_to_run).toContain('budget');
  });
});

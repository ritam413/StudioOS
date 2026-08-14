// scripts/test-day2.ts
// Test script for Day 2: Director Agent, Key Rotator, and Orchestrator.

import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env.local BEFORE loading modules
dotenv.config({ path: path.join(__dirname, '../.env.local') });

async function testDay2() {
  console.log('==============================================');
  console.log('StudioOS Day 2 Verification — Director Agent & Orchestrator');
  console.log('==============================================\n');

  console.log('Environment variable keys present in process.env:');
  const relevantKeys = Object.keys(process.env).filter(k =>
    /GROQ|GEMINI|GOOGLE|SUPABASE|KEY|URL/i.test(k)
  );
  console.log(relevantKeys);

  // Dynamic imports after env loaded
  const { runDirectorAgent } = await import('../lib/agents/director');
  const { runOrchestration } = await import('../lib/orchestrator');
  const { supabaseAdmin } = await import('../lib/supabaseAdmin');

  const demoProductionId = '11111111-1111-1111-1111-111111111111';
  const demoDeptId = '22222222-2222-2222-2222-222222222222';
  const demoSceneId = '55555555-5555-5555-5555-555555555515';

  // Helper to create DB event
  async function createTestEvent(updateType: string, description: string, delayMins: number) {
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

    if (uErr) throw new Error(`Insert department_update failed: ${uErr.message}`);

    const { data: eventData, error: eErr } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData.id,
        status: 'pending',
      })
      .select()
      .single();

    if (eErr) throw new Error(`Insert event failed: ${eErr.message}`);

    return eventData.id;
  }

  // Test 1: Direct Director Agent Triage (Equipment Failure)
  console.log('\n----------------------------------------------');
  console.log('Test 1: Director Agent Triage (Equipment Failure)');
  console.log('----------------------------------------------');

  try {
    const test1EventId = await createTestEvent(
      'equipment_failure',
      'Main generator failed on interior set. All key lights out. Delay 45 mins.',
      45
    );

    const directorResult1 = await runDirectorAgent({
      event_id: test1EventId,
      update_type: 'equipment_failure',
      description: 'Main generator failed on interior set. All key lights out. Delay 45 mins.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 45,
    });

    console.log('Provider used:', directorResult1.providerUsed);
    console.log('Classification:', directorResult1.output.classification);
    console.log('Severity:', directorResult1.output.severity);
    console.log('Agents to run:', directorResult1.output.agents_to_run);
    console.log('Routing notes:', directorResult1.output.routing_notes);
  } catch (err: any) {
    console.error('Test 1 failed:', err.message || err);
  }

  // Test 2: Direct Director Agent Triage (Actor Unavailable)
  console.log('\n----------------------------------------------');
  console.log('Test 2: Director Agent Triage (Actor Unavailable)');
  console.log('----------------------------------------------');

  try {
    const test2EventId = await createTestEvent(
      'actor_unavailable',
      'Lead actor stuck in heavy traffic due to accident. Delay 30 mins.',
      30
    );

    const directorResult2 = await runDirectorAgent({
      event_id: test2EventId,
      update_type: 'actor_unavailable',
      description: 'Lead actor stuck in heavy traffic due to accident. Delay 30 mins.',
      department_id: demoDeptId,
      scene_id: demoSceneId,
      delay_minutes: 30,
    });

    console.log('Provider used:', directorResult2.providerUsed);
    console.log('Classification:', directorResult2.output.classification);
    console.log('Severity:', directorResult2.output.severity);
    console.log('Agents to run:', directorResult2.output.agents_to_run);
    console.log('Routing notes:', directorResult2.output.routing_notes);
  } catch (err: any) {
    console.error('Test 2 failed:', err.message || err);
  }

  // Test 3: Full Orchestrator Flow via DB
  console.log('\n----------------------------------------------');
  console.log('Test 3: Full Orchestrator Execution');
  console.log('----------------------------------------------');

  try {
    const test3EventId = await createTestEvent(
      'equipment_failure',
      'Generator failure on scene 15 hallway shoot. Delay 45 mins.',
      45
    );

    console.log(`Created test Event ID: ${test3EventId}`);

    // Execute Orchestrator
    const orchResult = await runOrchestration(test3EventId);

    console.log('\nOrchestrator Execution Completed!');
    console.log('Final Event Status:', orchResult.status);
    console.log('Provider Used:', orchResult.provider_used);
    console.log('Director Classification:', orchResult.director_output.classification);
    console.log('Director Severity:', orchResult.director_output.severity);
    console.log('Executed Agents:', orchResult.executed_agents);
    console.log('Director Routing Notes:', orchResult.director_output.routing_notes);

    // Verify agent_runs in DB
    const { data: runsData, error: runsError } = await supabaseAdmin
      .from('agent_runs')
      .select('agent_name, output, reasoning, created_at')
      .eq('event_id', test3EventId);

    if (runsError) {
      console.error('Failed to query agent_runs:', runsError);
    } else {
      console.log(`\nPersisted Agent Runs in DB (${runsData.length} records):`);
      runsData.forEach((run, idx) => {
        console.log(`  ${idx + 1}. [${run.agent_name}] -> ${run.reasoning}`);
      });
    }
  } catch (err: any) {
    console.error('Test 3 failed:', err.message || err);
  }

  console.log('\n==============================================');
  console.log('Verification Finished!');
  console.log('==============================================');
  process.exit(0);
}

testDay2();

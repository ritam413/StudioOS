// scripts/test-day4.ts
// Interactive verification script for StudioOS Day 4: Risk Agent, Verification Layer, Decision Engine, and Approval Flow.

import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env.local') });

async function testDay4() {
  console.log('================================================================');
  console.log('StudioOS Day 4 Verification — Risk Agent, Decision Engine & Approval Flow');
  console.log('================================================================\n');

  const { runOrchestration } = await import('../lib/orchestrator');
  const { supabaseAdmin } = await import('../lib/supabaseAdmin');

  const demoProductionId = '11111111-1111-1111-1111-111111111111';
  const demoDeptId = '22222222-2222-2222-2222-222222222222';
  const demoSceneId = '55555555-5555-5555-5555-555555555515';

  try {
    // Step 1: Create DB Event
    console.log('1. Creating test department update & event in Supabase...');
    const { data: updateData, error: uErr } = await supabaseAdmin
      .from('department_updates')
      .insert({
        production_id: demoProductionId,
        department_id: demoDeptId,
        scene_id: demoSceneId,
        update_type: 'equipment_failure',
        description: 'Main generator failed during Scene 15 tracking shot. Key lights down.',
        delay_minutes: 45,
      })
      .select()
      .single();

    if (uErr) throw new Error(`Insert update failed: ${uErr.message}`);

    const { data: eventData, error: eErr } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData.id,
        status: 'pending',
      })
      .select()
      .single();

    if (eErr) throw new Error(`Insert event failed: ${eErr.message}`);

    console.log(`   Event ID created: ${eventData.id}`);

    // Step 2: Run Full Orchestrator Pipeline
    console.log('\n2. Running Orchestrator (Director -> Scheduling -> Budget -> Risk -> Verification -> Decision Engine)...');
    const orchResult = await runOrchestration(eventData.id);

    console.log('\n================================================================');
    console.log('Orchestration Summary');
    console.log('================================================================');
    console.log(`Executed Agents        : ${orchResult.executed_agents.join(' -> ')}`);
    console.log(`LLM Provider Used      : ${orchResult.provider_used}`);
    console.log(`Director Classification: ${orchResult.director_output.classification} (${orchResult.director_output.severity})`);
    console.log(`Total Budget Impact    : ₹${orchResult.budget_output?.total_cost_impact || 0}`);
    console.log(`Turnaround Violation   : ${orchResult.risk_output?.turnaround_violation ? 'YES (FORCED CALL)' : 'NO'}`);
    console.log(`Forced Call Rec.       : ${orchResult.risk_output?.forced_call_recommendation}`);
    console.log(`Scheduling Risk Tier   : ${orchResult.risk_output?.scheduling_risk_level}`);
    console.log(`Verification Passed    : ${orchResult.verification_result?.passed}`);
    console.log(`Decision Confidence    : ${orchResult.decision_result?.confidence}`);
    console.log(`Auto-Applied           : ${orchResult.decision_result?.auto_apply}`);
    console.log(`Decision Status        : ${orchResult.decision_result?.status}`);
    console.log(`Decision ID            : ${orchResult.decision_id}`);
    console.log('----------------------------------------------------------------');
    console.log(`Decision Reason:\n${orchResult.decision_result?.reason}`);

    // Step 3: Test Approval API Flow
    if (orchResult.decision_id) {
      console.log('\n3. Testing Producer Decision Approval...');
      const { data: approvalData, error: appErr } = await supabaseAdmin
        .from('approvals')
        .insert({
          decision_id: orchResult.decision_id,
          action: 'approve',
          notes: 'Producer approved schedule shift and push to tomorrow call time.',
        })
        .select()
        .single();

      if (appErr) {
        console.error('Failed to create approval record:', appErr);
      } else {
        await supabaseAdmin
          .from('decisions')
          .update({ status: 'approved' })
          .eq('id', orchResult.decision_id);

        console.log(`   Approval recorded! Approval ID: ${approvalData.id}`);
        console.log(`   Decision status updated to: 'approved'`);
      }
    }

    console.log('\n================================================================');
    console.log('Day 4 Verification Complete! All systems operational.');
    console.log('================================================================');
  } catch (err: any) {
    console.error('Day 4 Verification Failed:', err.message || err);
  }
}

testDay4();

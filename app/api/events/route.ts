// app/api/events/route.ts
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { runOrchestration } from '@/lib/orchestrator';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      production_id,
      department_id,
      scene_id,
      update_type,
      description,
      delay_minutes,
    } = body;

    // Validate required fields
    if (!production_id || !department_id || !scene_id || !update_type || delay_minutes === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Step 1: Write to department_updates
    const { data: updateData, error: updateError } = await supabaseAdmin
      .from('department_updates')
      .insert({
        production_id,
        department_id,
        scene_id,
        update_type,
        description,
        delay_minutes,
      })
      .select()
      .single();

    if (updateError) {
      console.error('Error inserting department update:', updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Step 2: Write to events pipeline
    const { data: eventData, error: eventError } = await supabaseAdmin
      .from('events')
      .insert({
        department_update_id: updateData.id,
        status: 'pending',
      })
      .select()
      .single();

    if (eventError) {
      console.error('Error inserting event:', eventError);
      return NextResponse.json({ error: eventError.message }, { status: 500 });
    }

    // Step 3: Trigger Orchestrator
    let orchestrationResult = null;
    try {
      orchestrationResult = await runOrchestration(eventData.id);
    } catch (orchError: any) {
      console.error('Orchestration trigger error:', orchError);
    }

    // Return the created event ID, status, decision details, and specialist agent outputs
    return NextResponse.json({
      success: true,
      event_id: eventData.id,
      department_update_id: updateData.id,
      status: orchestrationResult ? orchestrationResult.status : eventData.status,
      decision_id: orchestrationResult?.decision_id || null,
      director_output: orchestrationResult?.director_output || null,
      scheduling_output: orchestrationResult?.scheduling_output || null,
      budget_output: orchestrationResult?.budget_output || null,
      risk_output: orchestrationResult?.risk_output || null,
      verification_result: orchestrationResult?.verification_result || null,
      decision_result: orchestrationResult?.decision_result || null,
      provider_used: orchestrationResult?.provider_used || null,
      executed_agents: orchestrationResult?.executed_agents || [],
    });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

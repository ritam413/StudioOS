// app/api/decisions/[id]/approve/route.ts
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: decisionId } = await params;
    const body = await request.json();
    const { action, notes, modified_schedule } = body;

    if (!action || !['approve', 'reject', 'modify'].includes(action)) {
      return NextResponse.json(
        { error: "Invalid action. Must be 'approve', 'reject', or 'modify'" },
        { status: 400 }
      );
    }

    // 1. Fetch decision record
    const { data: decision, error: fetchErr } = await supabaseAdmin
      .from('decisions')
      .select('*')
      .eq('id', decisionId)
      .single();

    if (fetchErr || !decision) {
      return NextResponse.json(
        { error: `Decision not found for ID ${decisionId}` },
        { status: 404 }
      );
    }

    // 2. Insert into approvals table
    const { data: approvalData, error: approvalErr } = await supabaseAdmin
      .from('approvals')
      .insert({
        decision_id: decisionId,
        action,
        notes: notes || null,
      })
      .select()
      .single();

    if (approvalErr) {
      console.error('Error inserting approval record:', approvalErr);
      return NextResponse.json({ error: approvalErr.message }, { status: 500 });
    }

    // 3. Update decision status and apply scene schedule changes if approved/modified
    const newStatus = action === 'approve' ? 'approved' : action === 'modify' ? 'modified' : 'rejected';

    const { error: updateDecisionErr } = await supabaseAdmin
      .from('decisions')
      .update({ status: newStatus })
      .eq('id', decisionId);

    if (updateDecisionErr) {
      console.error('Error updating decision status:', updateDecisionErr);
    }

    // 4. Update scene schedule if approved or modified
    if (action === 'approve') {
      const proposedSchedule = decision.recommendation?.proposed_scene_order;
      if (Array.isArray(proposedSchedule)) {
        for (const scene of proposedSchedule) {
          if (scene.id) {
            await supabaseAdmin
              .from('scenes')
              .update({
                scheduled_start: scene.scheduled_start,
                scheduled_end: scene.scheduled_end,
                status: scene.status,
              })
              .eq('id', scene.id);
          }
        }
      }
    } else if (action === 'modify' && Array.isArray(modified_schedule)) {
      for (const scene of modified_schedule) {
        if (scene.id) {
          await supabaseAdmin
            .from('scenes')
            .update({
              scheduled_start: scene.scheduled_start,
              scheduled_end: scene.scheduled_end,
              status: scene.status,
            })
            .eq('id', scene.id);
        }
      }
    }

    return NextResponse.json({
      success: true,
      decision_id: decisionId,
      approval_id: approvalData.id,
      status: newStatus,
      notes: notes || null,
    });
  } catch (error: any) {
    console.error('Approval API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

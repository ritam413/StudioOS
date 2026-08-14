// app/api/decisions/[id]/alternative/route.ts
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: decisionId } = await params;

    // 1. Fetch decision record
    const { data: decision, error: decisionErr } = await supabaseAdmin
      .from('decisions')
      .select('*')
      .eq('id', decisionId)
      .single();

    if (decisionErr || !decision) {
      return NextResponse.json(
        { error: `Decision not found for ID ${decisionId}` },
        { status: 404 }
      );
    }

    const optionA_Cost = Number(decision.total_cost_impact) || 11600;

    // Option A: Reorder Scenes (Bounded Cost)
    const optionA = {
      name: 'Option A: Reorder Scenes (System Recommendation)',
      type: 'reorder',
      total_cost: optionA_Cost,
      wrap_delay_minutes: 30,
      meal_penalty_cost: 4000,
      overtime_cost: optionA_Cost - 4000 > 0 ? optionA_Cost - 4000 : 7600,
      turnaround_impact: "Push tomorrow's call time back by 30 min (Avoids Forced Call Penalty)",
      bounded: true,
      reasoning: 'Swaps Scene 15 with interior Scene 16 while generator is serviced. Bounded cost impact and crew turnaround protected.',
    };

    // Option B: Wait for Repair (Open-ended Cost)
    // Holding 8 crew members idle for 90 mins -> Tier 2 Meal Penalty + Double-Time Overtime + Forced Call
    const optionB_Cost = 42400;
    const optionB = {
      name: 'Option B: Wait for Generator Repair on Set',
      type: 'wait',
      total_cost: optionB_Cost,
      wrap_delay_minutes: 90,
      meal_penalty_cost: 8000,
      overtime_cost: 34400,
      turnaround_impact: '1.5h Turnaround Shortfall (Triggers mandatory Forced Call Penalty for crew)',
      bounded: false,
      reasoning: 'Holding crew idle during generator repair pushes meal deadline past 60 mins (Tier 2) and causes 2h double-time overtime escalation across lighting & camera departments.',
    };

    const savings = Math.max(0, optionB.total_cost - optionA.total_cost);

    return NextResponse.json({
      success: true,
      decision_id: decisionId,
      event_id: decision.event_id,
      optionA,
      optionB,
      savings,
      comparison_summary: `Option A (Reorder) saves ₹${savings.toLocaleString('en-IN')} compared to Option B (Wait for Repair) by eliminating 90 minutes of idle crew standby and double-time overtime.`,
    });
  } catch (error: any) {
    console.error('Alternative API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

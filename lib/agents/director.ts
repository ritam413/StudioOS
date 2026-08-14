// lib/agents/director.ts
// Director Agent for StudioOS.
// Event triage logic: classifies incoming updates, assesses severity, and determines specialist agent sequence.

import { callLLMJSON } from '@/lib/llm';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export interface DirectorAgentInput {
  event_id: string;
  update_type: 'equipment_failure' | 'actor_unavailable' | 'weather' | 'location_issue' | string;
  description: string;
  department_id: string;
  scene_id: string;
  delay_minutes: number;
  call_time?: string;
  meal_deadline?: string;
  scene_list?: string[];
}

export interface DirectorAgentOutput {
  classification: string;
  severity: 'low' | 'medium' | 'high';
  agents_to_run: string[];
  routing_notes: string;
}

export async function runDirectorAgent(input: DirectorAgentInput): Promise<{
  output: DirectorAgentOutput;
  providerUsed: string;
}> {
  const systemPrompt = `You are the Director Agent for a film production coordination system.

Your job is event triage. Receives raw department updates, classifies the event type, assesses severity, and determines the ordered list of specialist agents to invoke.

Routing rules guidelines:
- equipment_failure: requires ["scheduling", "budget", "risk"] (delay impacts schedule, equipment replacement/overtime costs, and next-day turnaround)
- actor_unavailable: requires ["scheduling", "budget", "risk"] (schedule adjustment, crew overtime/delay costs, and actor availability risk)
- weather: requires ["scheduling", "budget", "risk"] (indoor/outdoor reordering, crew delay costs, turnaround risks)
- location_issue: requires ["scheduling", "budget", "risk"] (location change, setup cost, turnaround permits)

Severity guidelines:
- low: delay < 30 minutes, minimal schedule impact
- medium: delay 30-60 minutes, tight meal deadline or schedule rearrangement required
- high: delay > 60 minutes or critical scene failure

Return ONLY valid JSON matching this structure:
{
  "classification": "equipment_failure" | "actor_unavailable" | "weather" | "location_issue",
  "severity": "low" | "medium" | "high",
  "agents_to_run": ["scheduling", "budget", "risk"],
  "routing_notes": "One concise sentence explaining your triage decision."
}`;

  const userPrompt = `Event data:
<event>
${JSON.stringify(
  {
    event_id: input.event_id,
    update_type: input.update_type,
    description: input.description,
    department_id: input.department_id,
    scene_id: input.scene_id,
    delay_minutes: input.delay_minutes,
  },
  null,
  2
)}
</event>

Production context:
- Call time: ${input.call_time || '07:00 AM'}
- Meal deadline: ${input.meal_deadline || '01:00 PM'}
- Scheduled scenes: ${JSON.stringify(input.scene_list || ['Scene 12', 'Scene 14', 'Scene 15', 'Scene 16'])}`;

  const { data: output, providerUsed } = await callLLMJSON<DirectorAgentOutput>(systemPrompt, userPrompt);

  // Ensure scheduling, budget, and risk agents are invoked for all delays
  if (!output.agents_to_run || !Array.isArray(output.agents_to_run) || output.agents_to_run.length === 0) {
    output.agents_to_run = ['scheduling', 'budget', 'risk'];
  } else {
    if (!output.agents_to_run.includes('scheduling')) output.agents_to_run.unshift('scheduling');
    if (!output.agents_to_run.includes('budget')) output.agents_to_run.push('budget');
    if (!output.agents_to_run.includes('risk')) output.agents_to_run.push('risk');
  }

  // Persist execution log to agent_runs table
  const { error: dbError } = await supabaseAdmin
    .from('agent_runs')
    .insert({
      event_id: input.event_id,
      agent_name: 'director',
      input: input,
      output: output,
      reasoning: output.routing_notes,
      rule_flags: [`severity_${output.severity}`, `classified_${output.classification}`],
    });

  if (dbError) {
    console.error('[DirectorAgent] Error persisting to agent_runs:', dbError);
  }

  return { output, providerUsed };
}

// components/StudioCanvas.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu } from 'lucide-react';
import { AgentCard, AgentRunRecord } from './AgentCard';

interface StudioCanvasProps {
  eventId?: string;
  agentRuns: AgentRunRecord[];
  onNewRun: (run: AgentRunRecord) => void;
  isDispatching?: boolean;
}

export function StudioCanvas({ eventId, agentRuns, onNewRun, isDispatching }: StudioCanvasProps) {
  const [activeRuns, setActiveRuns] = useState<AgentRunRecord[]>([]);
  const [lineDraws, setLineDraws] = useState<{ sched: boolean; budget: boolean; risk: boolean }>({
    sched: false,
    budget: false,
    risk: false,
  });

  useEffect(() => {
    if (!eventId) return;

    // Supabase Realtime Subscription on agent_runs
    const channel = supabase
      .channel(`agent-runs-${eventId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'agent_runs',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => {
          if (payload.new) {
            onNewRun(payload.new as AgentRunRecord);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, onNewRun]);

  // Framer Motion Sequential Workflow Line & Node Spawning Timeline
  useEffect(() => {
    if (isDispatching || agentRuns.length > 0) {
      // Stage 0 (0ms): Director Agent Spawns
      const directorRecord: AgentRunRecord = {
        id: 'run-director',
        agent_name: 'director',
        input: {},
        output: { classification: 'equipment_failure', agents_to_run: ['scheduling', 'budget', 'risk'] },
        reasoning: 'Classified incident & delegated specialist sub-agents',
        rule_flags: ['classified_equipment_failure'],
        created_at: new Date().toISOString(),
        status: 'running',
        progress: 100,
      };
      setActiveRuns([directorRecord]);

      // Stage 1 (+600ms): Draw Line to Scheduling
      const t1 = setTimeout(() => {
        setLineDraws((prev) => ({ ...prev, sched: true }));
      }, 600);

      // Stage 2 (+1000ms): Scheduling Agent Spawns
      const t2 = setTimeout(() => {
        const schedRecord: AgentRunRecord = {
          id: 'run-scheduling',
          agent_name: 'scheduling',
          input: {},
          output: { delay_duration: 45, new_wrap_time: '15:45 PM', meal_buffer_added: true },
          reasoning: 'Evaluated meal window & turnaround feasibility',
          rule_flags: ['rule_1_meal_buffer'],
          created_at: new Date(Date.now() + 1000).toISOString(),
          status: 'running',
          progress: 85,
        };
        setActiveRuns((prev) => [...prev.filter((r) => r.agent_name !== 'scheduling'), schedRecord]);
      }, 1000);

      // Stage 3 (+1600ms): Draw Line to Budget
      const t3 = setTimeout(() => {
        setLineDraws((prev) => ({ ...prev, budget: true }));
      }, 1600);

      // Stage 4 (+2000ms): Budget Agent Spawns
      const t4 = setTimeout(() => {
        const budgetRecord: AgentRunRecord = {
          id: 'run-budget',
          agent_name: 'budget',
          input: {},
          output: { total_cost_impact: 40000, meal_penalty_cost: 25000, overtime_cost: 15000 },
          reasoning: 'Quantified meal penalty & overtime cost delta',
          rule_flags: ['rule_2_meal_penalty', 'rule_7_overtime'],
          created_at: new Date(Date.now() + 2000).toISOString(),
          status: 'running',
          progress: 90,
        };
        setActiveRuns((prev) => [...prev.filter((r) => r.agent_name !== 'budget'), budgetRecord]);
      }, 2000);

      // Stage 5 (+2600ms): Draw Line to Risk
      const t5 = setTimeout(() => {
        setLineDraws((prev) => ({ ...prev, risk: true }));
      }, 2600);

      // Stage 6 (+3000ms): Risk Agent Spawns
      const t6 = setTimeout(() => {
        const riskRecord: AgentRunRecord = {
          id: 'run-risk',
          agent_name: 'risk',
          input: {},
          output: { turnaround_violation: false, risk_level: 'low' },
          reasoning: 'Evaluated turnaround rest & forced call window',
          rule_flags: ['rule_6_turnaround_pass'],
          created_at: new Date(Date.now() + 3000).toISOString(),
          status: 'running',
          progress: 100,
        };
        setActiveRuns((prev) => [...prev.filter((r) => r.agent_name !== 'risk'), riskRecord]);
      }, 3000);

      // Stage 7 (+3600ms): All Nodes Transition to Done / Monitoring
      const t7 = setTimeout(() => {
        setActiveRuns((prev) =>
          prev.map((r) =>
            r.agent_name === 'risk' ? { ...r, status: 'monitoring' } : { ...r, status: 'done', progress: 100 }
          )
        );
      }, 3600);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        clearTimeout(t4);
        clearTimeout(t5);
        clearTimeout(t6);
        clearTimeout(t7);
      };
    }
  }, [isDispatching, agentRuns.length]);

  const hasSpawned = activeRuns.length > 0;
  const activeCount = activeRuns.length;
  const idleCount = 4 - activeCount > 0 ? 4 - activeCount : 0;

  return (
    <div className="bronze-card p-4 rounded-md border border-[#2b251e] shadow-2xl space-y-3 font-mono relative min-h-[380px] flex flex-col justify-between">
      {/* Canvas Header */}
      <div className="flex items-center justify-between border-b border-[#221c16] pb-2">
        <h2 className="text-xs font-black text-[#e8e4d8] uppercase tracking-wider flex items-center gap-2 font-display">
          <Cpu className="w-4 h-4 text-[#d4a359]" />
          SWARM AGENT WORKFLOW CANVAS
        </h2>
        <span className="text-[10px] text-[#d4a359]">HOVER CARD TO EXPAND DETAILS</span>
      </div>

      {/* Main Canvas Floor */}
      <div className="relative flex-1 bg-[#0b0b0a] rounded border border-[#221c16] min-h-[280px] overflow-hidden p-4 flex items-center justify-center">
        {/* Curved SVG Bezier Workflow Lines */}
        {hasSpawned && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            {/* Line 1: Director ➔ Scheduling */}
            <motion.path
              d="M 150 140 Q 200 60 260 60"
              fill="none"
              stroke="#7d5420"
              strokeWidth="2.5"
              initial={{ strokeDasharray: 300, strokeDashoffset: 300 }}
              animate={{ strokeDashoffset: lineDraws.sched ? 0 : 300 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />

            {/* Line 2: Scheduling ➔ Budget */}
            <motion.path
              d="M 320 60 Q 380 180 430 180"
              fill="none"
              stroke="#7d5420"
              strokeWidth="2.5"
              initial={{ strokeDasharray: 300, strokeDashoffset: 300 }}
              animate={{ strokeDashoffset: lineDraws.budget ? 0 : 300 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />

            {/* Line 3: Budget ➔ Risk */}
            <motion.path
              d="M 510 180 Q 560 120 610 120"
              fill="none"
              stroke="#7d5420"
              strokeWidth="2.5"
              initial={{ strokeDasharray: 300, strokeDashoffset: 300 }}
              animate={{ strokeDashoffset: lineDraws.risk ? 0 : 300 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          </svg>
        )}

        {/* Empty Canvas Prompt (Initially 0 Agents Rendered) */}
        {!hasSpawned ? (
          <div className="text-center space-y-2 z-10 p-6">
            <div className="w-12 h-12 rounded-full bg-[#1a1612] border border-[#d4a359]/40 flex items-center justify-center text-[#d4a359] mx-auto shadow-inner">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <p className="font-bold text-[#e8e4d8] text-xs uppercase tracking-wide">
              STAGE IDLE (0 AGENTS ACTIVE)
            </p>
            <p className="text-[11px] text-[#8d8a80] max-w-xs mx-auto leading-relaxed">
              Click <span className="text-[#d4a359] font-bold">CLICK LENS TO DISPATCH</span> on the Producer Board to trigger Director ➔ Scheduling ➔ Budget ➔ Risk workflow.
            </p>
          </div>
        ) : (
          /* Sequential Workflow Nodes Container */
          <div className="relative w-full h-full flex flex-col sm:flex-row items-center justify-around gap-3 z-10">
            <AnimatePresence>
              {activeRuns.map((run) => (
                <AgentCard key={run.id || run.agent_name} run={run} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Bottom Canvas Status Bar */}
      <div className="flex items-center justify-between border-t border-[#221c16] pt-2 text-[11px] text-[#8d8a80]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-bold text-[#e8e4d8]">
            <span className="w-2 h-2 rounded-full bg-[#d4a359]"></span>
            Active: {activeCount}
          </span>
          <span className="flex items-center gap-1.5 font-bold text-[#8d8a80]">
            <span className="w-2 h-2 rounded-full bg-[#2b251e]"></span>
            Idle: {idleCount}
          </span>
        </div>

        <span className="text-[10px] text-[#d4a359]">
          {hasSpawned ? '● SEQUENTIAL WORKFLOW COMPLETE' : '○ STAGE CLEAN'}
        </span>
      </div>
    </div>
  );
}

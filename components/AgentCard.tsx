// components/AgentCard.tsx
'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clapperboard, Calendar, DollarSign, AlertTriangle, ArrowRight } from 'lucide-react';

export interface AgentRunRecord {
  id: string;
  agent_name: string;
  input: any;
  output: any;
  reasoning: string;
  rule_flags: string[];
  created_at: string;
  status?: string;
  progress?: number;
}

export function AgentCard({ run }: { run: AgentRunRecord }) {
  const [isHovered, setIsHovered] = useState(false);

  const getAgentInfo = (name: string) => {
    switch (name.toLowerCase()) {
      case 'director':
        return {
          title: 'DIRECTOR',
          icon: Clapperboard,
          handoffTo: 'Scheduling Agent',
          problem: 'Event Triage & Department Routing',
          solution: 'Dispatched 3-agent specialist pipeline',
          color: '#d4a359',
        };
      case 'scheduling':
        return {
          title: 'SCHEDULING',
          icon: Calendar,
          handoffTo: 'Budget Agent',
          problem: 'Scene Reorder & Turnaround Check',
          solution: 'Reordered call sheet to 15:00 with 15m meal buffer',
          color: '#d4a359',
        };
      case 'budget':
        return {
          title: 'BUDGET',
          icon: DollarSign,
          handoffTo: 'Risk Agent',
          problem: 'Meal Penalty & Overtime Quantification',
          solution: `Calculated cost impact: ₹${(run.output?.total_cost_impact || 40000).toLocaleString('en-IN')}`,
          color: '#8faf72',
        };
      case 'risk':
        return {
          title: 'RISK',
          icon: AlertTriangle,
          handoffTo: 'Producer Gate',
          problem: 'Cascading Rest & Forced Call Risk',
          solution: run.output?.turnaround_violation ? 'Alerted 12h turnaround violation' : 'Turnaround verified compliant',
          color: '#e05a47',
        };
      default:
        return {
          title: name.toUpperCase(),
          icon: Clapperboard,
          handoffTo: 'Next Pipeline Step',
          problem: 'Telemetry Evaluation',
          solution: run.reasoning,
          color: '#d4a359',
        };
    }
  };

  const info = getAgentInfo(run.agent_name);
  const IconComponent = info.icon;
  const statusState = run.status || 'running';

  return (
    <motion.div
      layout
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      initial={{ scale: 0.04, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.15, zIndex: 40 }}
      transition={{ type: 'spring', stiffness: 350, damping: 22 }}
      className={`bronze-card p-3 rounded-md border border-[#2b251e] space-y-2 relative skipper-bracket-box cursor-pointer transition-all shadow-2xl font-mono min-w-[155px] ${
        info.title === 'DIRECTOR' ? 'border-2 border-[#d4a359]' : ''
      }`}
    >
      {/* Compact Unexpanded Header: Icon, Agent Name & Status Dot */}
      <div className="flex items-center justify-between border-b border-[#221c16] pb-1.5">
        <div className="flex items-center gap-1.5">
          <div className="p-1 rounded bg-[#0d0c0a] text-[#d4a359] border border-[#2b251e]">
            <IconComponent className="w-3.5 h-3.5" style={{ color: info.color }} />
          </div>
          <span className="text-xs font-black text-[#e8e4d8] uppercase tracking-wider font-display">
            {info.title}
          </span>
        </div>

        {/* Status Dot */}
        <div className="flex items-center gap-1 text-[9px] text-[#8d8a80]">
          <span
            className={`w-2 h-2 rounded-full ${
              statusState === 'running'
                ? 'bg-[#d4a359] animate-pulse'
                : statusState === 'done'
                ? 'bg-[#8faf72]'
                : 'bg-[#8a8a6a]'
            }`}
          ></span>
        </div>
      </div>

      {/* Mini Status Label & Progress Bar (Always Visible) */}
      <div className="space-y-1">
        <div className="flex justify-between text-[9px] text-[#8d8a80]">
          <span className="capitalize font-bold text-[#e8e4d8]">{statusState}</span>
          <span>{run.progress || 100}%</span>
        </div>
        <div className="w-full bg-[#0d0c0a] h-1 rounded-full overflow-hidden border border-[#221c16]">
          <div
            className="bg-[#d4a359] h-full transition-all duration-500"
            style={{ width: `${run.progress || 100}%` }}
          ></div>
        </div>
      </div>

      {/* Expanded Hover Details: Problem, Solution, and Handoffing Target */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
            className="pt-2 border-t border-[#221c16] text-[10px] space-y-2 font-mono pr-3"
          >
            <div>
              <span className="text-[8px] text-[#8d8a80] uppercase font-bold block">PROBLEM:</span>
              <span className="text-[#e8e4d8] font-medium leading-tight">{info.problem}</span>
            </div>

            <div>
              <span className="text-[8px] text-[#8d8a80] uppercase font-bold block">SOLUTION:</span>
              <span className="text-[#d4a359] font-medium leading-tight">{info.solution}</span>
            </div>

            <div>
              <span className="text-[8px] text-[#8d8a80] uppercase font-bold block">HANDOFFING TO:</span>
              <span className="text-[#8faf72] font-bold flex items-center gap-1 mt-0.5">
                <ArrowRight className="w-3 h-3 text-[#8faf72] shrink-0" />
                {info.handoffTo}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// components/LiveFeed.tsx
'use client';

import React, { useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { AgentCard, AgentRunRecord } from './AgentCard';

interface LiveFeedProps {
  eventId?: string;
  agentRuns: AgentRunRecord[];
  onNewRun: (run: AgentRunRecord) => void;
}

export function LiveFeed({ eventId, agentRuns, onNewRun }: LiveFeedProps) {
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 font-display">
          <span className="inline-block w-2 h-2 rounded-full bg-amber-400"></span>
          Swarm Execution Timeline ({agentRuns.length} runs logged)
        </h2>
        <span className="text-[10px] text-amber-400 font-bold font-sans">Realtime Postgres Channel</span>
      </div>

      {agentRuns.length === 0 ? (
        <div className="neumorphic-card p-10 rounded-lg text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-3 font-sans">
          <div className="p-3 rounded-md neumorphic-inset text-amber-400 border border-amber-500/20">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <p className="font-bold text-white font-display text-sm">No Active Event Streamed</p>
          <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
            Select a preset scenario above (Generator Breakdown, Actor Delayed, Sudden Rain) to trigger the Director, Scheduling, Budget, and Risk agents in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {agentRuns.map((run) => (
            <AgentCard key={run.id || run.created_at} run={run} />
          ))}
        </div>
      )}
    </div>
  );
}

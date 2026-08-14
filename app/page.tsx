// app/page.tsx
'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { Header } from '@/components/Header';
import { KPICards } from '@/components/KPICards';
import { StudioCanvas } from '@/components/StudioCanvas';
import { AgentRunRecord } from '@/components/AgentCard';
import { TheBoardInspector } from '@/components/TheBoardInspector';
import { AlternativeComparisonModal } from '@/components/AlternativeComparisonModal';
import { SinglePromptComparisonModal } from '@/components/SinglePromptComparisonModal';

export default function Home() {
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [delayMinutes, setDelayMinutes] = useState<number>(45);
  const [totalCostImpact, setTotalCostImpact] = useState<number>(40000);
  const [confidenceScore, setConfidenceScore] = useState<number>(0.8);
  const [status, setStatus] = useState<string>('ready');
  const [agentRuns, setAgentRuns] = useState<AgentRunRecord[]>([]);
  const [decision, setDecision] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  const [alternativeModalOpen, setAlternativeModalOpen] = useState<boolean>(false);
  const [singlePromptModalOpen, setSinglePromptModalOpen] = useState<boolean>(false);
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>('');
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [activeEventData, setActiveEventData] = useState<any | null>(null);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);

  const triggerCameraFlash = () => {
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 350);
  };

  const handleTriggerDispatchSequence = () => {
    triggerCameraFlash();
    setIsDispatching(true);
  };

  // Submit Department Update Event
  const handleSubmitEvent = async (eventData: {
    production_id: string;
    department_id: string;
    scene_id: string;
    update_type: string;
    description: string;
    delay_minutes: number;
  }) => {
    setIsSubmitting(true);
    setDelayMinutes(eventData.delay_minutes);
    setActiveEventData(eventData);

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
      });

      const data = await res.json();

      if (data.success) {
        setActiveEventId(data.event_id);
        const currentStatus = data.decision_result?.status || data.status || 'resolved';
        setStatus(currentStatus);

        const realCostImpact = data.budget_output?.total_cost_impact ?? 40000;
        const realConfidence = data.decision_result?.confidence ?? 0.8;
        setTotalCostImpact(realCostImpact);
        setConfidenceScore(realConfidence);

        // Fetch persisted agent_runs directly from Supabase for this event_id
        const { data: dbRuns } = await supabase
          .from('agent_runs')
          .select('*')
          .eq('event_id', data.event_id)
          .order('created_at', { ascending: true });

        if (dbRuns && dbRuns.length > 0) {
          setAgentRuns(dbRuns as AgentRunRecord[]);
        }

        // Create Decision state
        const decisionObj = {
          id: data.decision_id || data.event_id || `decision-${Date.now()}`,
          status: currentStatus,
          confidence: realConfidence,
          total_cost_impact: realCostImpact,
          auto_applied: data.decision_result?.auto_apply ?? false,
          recommendation: {
            summary: data.decision_result?.recommendation_summary ||
              data.director_output?.routing_notes ||
              `Absorb ${eventData.delay_minutes}-minute ${eventData.update_type.replace('_', ' ')} delay. Total cost impact ₹${realCostImpact.toLocaleString('en-IN')}.`,
          },
        };

        setDecision(decisionObj);
        setSelectedDecisionId(decisionObj.id);
      }
    } catch (err: any) {
      console.error('Error submitting event:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Producer Approval / Rejection
  const handleApproveDecision = async (decisionId: string, action: 'approve' | 'reject', feedback?: string) => {
    setIsActionLoading(true);
    try {
      const res = await fetch(`/api/decisions/${decisionId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, notes: feedback || `Producer selected ${action}` }),
      });

      const data = await res.json();
      if (data.success) {
        const newStatus = action === 'approve' ? 'approved' : 'rejected';
        setStatus(newStatus);
        setDecision((prev: any) => (prev ? { ...prev, status: newStatus } : null));
      }
    } catch (err: any) {
      console.error('Error approving decision:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleNewRealtimeRun = (newRun: AgentRunRecord) => {
    setAgentRuns((prev) => {
      if (prev.some((r) => r.id === newRun.id)) return prev;
      return [...prev, newRun];
    });
  };

  return (
    <div className="min-h-screen bg-[#0d0c0a] text-[#e8e4d8] flex flex-col font-sans selection:bg-[#d4a359] selection:text-black relative overflow-x-hidden">
      {/* Camera Flash Burst Overlay */}
      {flashActive && <div className="fixed inset-0 z-50 exposure-flash-overlay"></div>}

      {/* Top Film Sprocket Header */}
      <Header />

      {/* Main Container matching Exact Wireframe 2-Column Composition */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Column (2 cols): Telemetry Gauges (Top) + Swarm Canvas (~70% height) */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Telemetry Gauges Panel (Top) */}
            <KPICards
              delayMinutes={delayMinutes}
              totalCostImpact={totalCostImpact}
              confidenceScore={confidenceScore}
              status={status}
            />

            {/* 2. Swarm Agent Workspace Canvas (Stage) */}
            <StudioCanvas
              eventId={activeEventId || undefined}
              agentRuns={agentRuns}
              onNewRun={handleNewRealtimeRun}
              isDispatching={isDispatching}
            />
          </div>

          {/* Right Column (1 col): Merged Producer Paper Board (Report & Incident Presets + Result) */}
          <div className="lg:col-span-1">
            <TheBoardInspector
              decision={decision}
              activeEventData={activeEventData}
              onSubmitEvent={handleSubmitEvent}
              onApprove={handleApproveDecision}
              onOpenAlternativeModal={(decId) => {
                setSelectedDecisionId(decId);
                setAlternativeModalOpen(true);
              }}
              onOpenSinglePromptModal={(decId) => {
                setSelectedDecisionId(decId);
                setSinglePromptModalOpen(true);
              }}
              isSubmitting={isSubmitting}
              isActionLoading={isActionLoading}
              onTriggerDispatch={handleTriggerDispatchSequence}
            />
          </div>
        </div>
      </main>

      {/* Alternative Comparison Sheet Modal */}
      <AlternativeComparisonModal
        decisionId={selectedDecisionId}
        isOpen={alternativeModalOpen}
        onClose={() => setAlternativeModalOpen(false)}
      />

      {/* Single-Prompt Baseline Benchmark Modal */}
      <SinglePromptComparisonModal
        decisionId={selectedDecisionId}
        isOpen={singlePromptModalOpen}
        onClose={() => setSinglePromptModalOpen(false)}
      />
    </div>
  );
}

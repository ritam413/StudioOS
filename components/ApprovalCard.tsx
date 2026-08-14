// components/ApprovalCard.tsx
'use client';

import React from 'react';

interface DecisionRecord {
  id: string;
  status: 'pending_approval' | 'approved' | 'rejected' | 'auto_applied';
  confidence: number;
  total_cost_impact: number;
  auto_applied: boolean;
  recommendation?: {
    summary?: string;
  };
}

interface ApprovalCardProps {
  decision: DecisionRecord;
  onApprove: (decisionId: string, action: 'approve' | 'reject') => Promise<void>;
  onOpenAlternativeModal: (decisionId: string) => void;
  isActionLoading: boolean;
}

export function ApprovalCard({
  decision,
  onApprove,
  onOpenAlternativeModal,
  isActionLoading,
}: ApprovalCardProps) {
  const isApproved = decision.status === 'approved' || decision.status === 'auto_applied';
  const isRejected = decision.status === 'rejected';

  return (
    <div className={`neumorphic-card p-5 rounded-lg border ${
      isApproved
        ? 'border-emerald-500/40'
        : isRejected
        ? 'border-rose-500/40'
        : 'border-amber-500/40'
    } shadow-md space-y-4 font-sans`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-md neumorphic-inset text-amber-400 border border-amber-500/20">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="font-bold text-white text-sm tracking-wide font-display">Producer Decision Gate</h3>
            <p className="text-[11px] text-slate-400">Autonomous Risk & Financial Review</p>
          </div>
        </div>
        <span
          className={`px-2.5 py-0.5 text-[11px] font-bold uppercase rounded-md border ${
            isApproved
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : isRejected
              ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
          }`}
        >
          {decision.status.replace('_', ' ')}
        </span>
      </div>

      {/* Decision Summary Box */}
      <div className="neumorphic-inset p-3.5 rounded-md space-y-2 text-xs">
        <div className="flex justify-between text-slate-400 text-[11px]">
          <span>Confidence Score:</span>
          <span className="text-amber-400 font-bold">
            {Math.round((decision.confidence || 0) * 100)}%
          </span>
        </div>

        <div className="flex justify-between text-slate-400 text-[11px]">
          <span>Calculated Cost Impact:</span>
          <span className="text-emerald-400 font-bold">
            ₹{(decision.total_cost_impact || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="border-t border-slate-800 pt-2 text-slate-200 leading-relaxed font-normal">
          {decision.recommendation?.summary ||
            `Recommended schedule reorder for Scene 15 delay. Absorbs overtime penalties while keeping overall daily budget under ceiling.`}
        </div>
      </div>

      {/* Interactive Action Controls */}
      <div className="space-y-2.5 pt-1">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onApprove(decision.id, 'approve')}
            disabled={isActionLoading}
            className="clay-button px-3 py-2.5 rounded-md text-xs font-semibold text-emerald-400 border border-emerald-500/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            Approve & Update
          </button>

          <button
            onClick={() => onApprove(decision.id, 'reject')}
            disabled={isActionLoading}
            className="clay-button px-3 py-2.5 rounded-md text-xs font-semibold text-rose-400 border border-rose-500/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Reject Fix
          </button>
        </div>

        {/* Compare Alternative Option Button */}
        <button
          onClick={() => onOpenAlternativeModal(decision.id)}
          className="w-full clay-button-amber py-2.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
        >
          <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Compare Alternative Option
        </button>
      </div>
    </div>
  );
}

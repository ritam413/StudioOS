// components/AlternativeComparisonModal.tsx
'use client';

import React from 'react';
import { Scale, CheckCircle2, XCircle, DollarSign, X } from 'lucide-react';

interface AlternativeComparisonModalProps {
  decisionId: string;
  isOpen: boolean;
  onClose: () => void;
}

export function AlternativeComparisonModal({
  decisionId,
  isOpen,
  onClose,
}: AlternativeComparisonModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in font-mono">
      <div className="board-paper-stock w-full max-w-4xl p-6 rounded-md border-2 border-[#d4cebe] shadow-2xl space-y-5 relative overflow-hidden">
        {/* Brass Paperclip Visual Detail */}
        <div className="absolute top-2 right-12 w-6 h-10 border-2 border-[#9a9890] rounded-t-full border-b-0 pointer-events-none"></div>

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b-2 border-[#1f1d1a]/15 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#ebe6dc] text-[#1f1d1a] border border-[#d4cebe]">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#1f1d1a] font-display uppercase tracking-tight">
                  OPTION AUDIT COMPARISON SHEET
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#1f1d1a] text-[#f4f0ea] rounded">
                  DECISION #{decisionId.slice(0, 8)}
                </span>
              </div>
              <p className="text-xs text-[#1f1d1a]/70 font-sans">
                Quantified comparison: Swarm Schedule Reorder (Option A) vs. Standby Delay (Option B)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#ebe6dc] text-[#1f1d1a] hover:bg-[#d4cebe] transition-colors cursor-pointer border border-[#d4cebe]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Side by Side Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option A: Autonomous AI Schedule Reorder */}
          <div className="bg-[#ebe6dc]/80 p-4 rounded border-2 border-[#2e7d32] space-y-3 relative">
            <div className="flex justify-between items-center border-b border-[#1f1d1a]/10 pb-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase rounded bg-[#2e7d32] text-white">
                OPTION A (RECOMMENDED)
              </span>
              <span className="text-xs font-bold text-[#2e7d32]">CONFIDENCE 80%</span>
            </div>

            <div>
              <h3 className="text-sm font-black text-[#1f1d1a] font-display uppercase">
                BOUNDED SWARM REORDER
              </h3>
              <p className="text-xs text-[#1f1d1a]/80 font-sans mt-1">
                Reorders Scene 16 dialogue while generator is repaired. Absorbs meal penalty within grace window.
              </p>
            </div>

            <div className="bg-[#f4f0ea] p-3 rounded space-y-1 text-xs border border-[#d4cebe]">
              <div className="flex justify-between text-[#1f1d1a]/70">
                <span>Overtime Cost:</span>
                <span className="text-[#1f1d1a] font-bold">₹4,000</span>
              </div>
              <div className="flex justify-between text-[#1f1d1a]/70">
                <span>Meal Penalty Cost:</span>
                <span className="text-[#1f1d1a] font-bold">₹7,600</span>
              </div>
              <div className="flex justify-between text-[#1f1d1a] border-t border-[#1f1d1a]/15 pt-1.5 font-bold">
                <span>Total Financial Impact:</span>
                <span className="text-[#2e7d32] text-sm font-black">₹11,600</span>
              </div>
            </div>

            <div className="text-[11px] text-[#2e7d32] bg-[#2e7d32]/10 p-2.5 rounded border border-[#2e7d32]/30 flex items-center gap-1.5 font-sans font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2e7d32]" />
              <span>Guarantees wrap time under hard 12-hour limit. Zero turnaround violations.</span>
            </div>
          </div>

          {/* Option B: Open-Ended Standby Wait */}
          <div className="bg-[#ebe6dc]/40 p-4 rounded border border-[#c62828]/40 space-y-3">
            <div className="flex justify-between items-center border-b border-[#1f1d1a]/10 pb-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase rounded bg-[#1f1d1a]/20 text-[#1f1d1a]">
                OPTION B (STANDBY WAIT)
              </span>
              <span className="text-xs font-bold text-[#c62828]">CONFIDENCE 40%</span>
            </div>

            <div>
              <h3 className="text-sm font-black text-[#1f1d1a] font-display uppercase">
                HOLD SET & STANDBY
              </h3>
              <p className="text-xs text-[#1f1d1a]/80 font-sans mt-1">
                Entire crew waits on set without shooting. Triggers unmitigated overtime & late meal penalties.
              </p>
            </div>

            <div className="bg-[#f4f0ea] p-3 rounded space-y-1 text-xs border border-[#d4cebe]">
              <div className="flex justify-between text-[#1f1d1a]/70">
                <span>Idle Crew Standby:</span>
                <span className="text-[#1f1d1a] font-bold">₹25,000</span>
              </div>
              <div className="flex justify-between text-[#1f1d1a]/70">
                <span>Unmitigated Overtime:</span>
                <span className="text-[#1f1d1a] font-bold">₹17,400</span>
              </div>
              <div className="flex justify-between text-[#1f1d1a] border-t border-[#1f1d1a]/15 pt-1.5 font-bold">
                <span>Total Financial Impact:</span>
                <span className="text-[#c62828] text-sm font-black">₹42,400+</span>
              </div>
            </div>

            <div className="text-[11px] text-[#c62828] bg-[#c62828]/10 p-2.5 rounded border border-[#c62828]/30 flex items-center gap-1.5 font-sans font-medium">
              <XCircle className="w-4 h-4 shrink-0 text-[#c62828]" />
              <span>Breaks 12-hour turnaround window, triggering Forced Call penalties tomorrow.</span>
            </div>
          </div>
        </div>

        {/* Savings Summary Banner */}
        <div className="bg-[#ebe6dc] p-3.5 rounded border border-[#d4cebe] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#2e7d32] text-white">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-[#1f1d1a]/70 uppercase block font-bold">
                PRODUCER NET COST SAVINGS:
              </span>
              <span className="text-base font-black text-[#2e7d32] font-display">
                ₹30,800 SAVED WITH OPTION A REORDER
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded text-xs font-mono font-bold bg-[#1f1d1a] text-white hover:bg-[#2a2723] cursor-pointer"
          >
            CLOSE COMPARISON
          </button>
        </div>
      </div>
    </div>
  );
}

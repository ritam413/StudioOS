// components/TheBoardInspector.tsx
'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, CheckCircle2, XCircle, Scale, ArrowRight, CloudRain, Zap, ShieldAlert, UserX, Send, Cpu } from 'lucide-react';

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

interface TheBoardInspectorProps {
  decision: DecisionRecord | null;
  activeEventData?: any;
  onSubmitEvent: (eventData: {
    production_id: string;
    department_id: string;
    scene_id: string;
    update_type: string;
    description: string;
    delay_minutes: number;
  }) => Promise<void>;
  onApprove: (decisionId: string, action: 'approve' | 'reject', feedback?: string) => Promise<void>;
  onOpenAlternativeModal: (decisionId: string) => void;
  onOpenSinglePromptModal?: (decisionId: string) => void;
  isSubmitting: boolean;
  isActionLoading: boolean;
  onTriggerDispatch?: () => void;
}

export function TheBoardInspector({
  decision,
  activeEventData,
  onSubmitEvent,
  onApprove,
  onOpenAlternativeModal,
  onOpenSinglePromptModal,
  isSubmitting,
  isActionLoading,
  onTriggerDispatch,
}: TheBoardInspectorProps) {
  const [activeTab, setActiveTab] = useState<'report' | 'result'>('report');
  const [updateType, setUpdateType] = useState('equipment_failure');
  const [description, setDescription] = useState('Generator failure on Scene 14 interior setup. Key lights down.');
  const [delayMinutes, setDelayMinutes] = useState(45);
  const [activePreset, setActivePreset] = useState<string>('eq');
  const [isFiringLens, setIsFiringLens] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [showRejectDrawer, setShowRejectDrawer] = useState(false);

  const isApproved = decision?.status === 'approved' || decision?.status === 'auto_applied';
  const isRejected = decision?.status === 'rejected';

  const handleDispatchClick = () => {
    setIsFiringLens(true);
    if (onTriggerDispatch) {
      onTriggerDispatch();
    }

    onSubmitEvent({
      production_id: '11111111-1111-1111-1111-111111111111',
      department_id: '22222222-2222-2222-2222-222222222222',
      scene_id: '55555555-5555-5555-5555-555555555515',
      update_type: updateType,
      description: description,
      delay_minutes: Number(delayMinutes),
    });

    setTimeout(() => setIsFiringLens(false), 520);
    // Auto-slide to RESULT tab 4000ms after sequential dispatch workflow completes
    setTimeout(() => setActiveTab('result'), 4000);
  };

  return (
    <div className="relative w-full">
      {/* Metallic Binder Clip Top Feature */}
      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 w-32 h-6 board-binder-clip rounded-t-sm flex items-center justify-center border-b border-[#44423e]">
        <div className="w-12 h-1 bg-[#2a2926] rounded-full shadow-inner"></div>
      </div>

      {/* The Board Paper Stock */}
      <div className="board-paper-stock rounded-md p-5 pt-7 relative min-h-[560px] flex flex-col justify-between overflow-hidden shadow-2xl">
        <div>
          {/* Top Header & Page Navigation Tabs */}
          <div className="flex items-center justify-between border-b-2 border-[#1f1d1a]/15 pb-3">
            <div>
              <span className="text-[9px] font-mono font-bold tracking-widest text-[#1f1d1a]/60 uppercase block">
                PRODUCER LOG SHEET • FORM 14-B
              </span>
              <h3 className="text-base font-black text-[#1f1d1a] font-display uppercase tracking-tight">
                THE PRODUCER BOARD
              </h3>
            </div>

            {/* Sideways Page Navigation Tabs */}
            <div className="flex items-center gap-1 bg-[#ebe6dc] p-1 rounded border border-[#d4cebe] font-mono">
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`px-3 py-1 text-xs font-bold rounded transition-all cursor-pointer ${
                  activeTab === 'report'
                    ? 'bg-[#1f1d1a] text-[#f4f0ea] shadow'
                    : 'text-[#1f1d1a]/70 hover:text-[#1f1d1a]'
                }`}
              >
                1. REPORT
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('result')}
                className={`px-3 py-1 text-xs font-bold rounded transition-all cursor-pointer ${
                  activeTab === 'result'
                    ? 'bg-[#1f1d1a] text-[#f4f0ea] shadow'
                    : 'text-[#1f1d1a]/70 hover:text-[#1f1d1a]'
                }`}
              >
                2. RESULT
              </button>
            </div>
          </div>

          {/* Rubber Ink Stamps */}
          {isApproved && (
            <div className="my-2 flex justify-end">
              <span className="rubber-stamp stamp-approved">
                ✓ APPROVED & EXECUTED
              </span>
            </div>
          )}

          {isRejected && (
            <div className="my-2 flex justify-end">
              <span className="rubber-stamp stamp-rejected">
                × REJECTED BY PRODUCER
              </span>
            </div>
          )}

          {/* Sideways Slide Clipboard Document Container */}
          <div className="my-3 overflow-hidden">
            <AnimatePresence mode="wait">
              {activeTab === 'report' ? (
                <motion.div
                  key="report-page"
                  initial={{ x: -25, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -25, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
                  className="space-y-3.5 font-mono"
                >
                  <div className="board-eyebrow text-[10px]">INCIDENT REPORT & PRESETS</div>
                  <div className="board-title text-lg font-bold border-b border-[#1f1d1a]/20 pb-2">
                    Generator failure — Scene 14
                  </div>

                  {/* Incident Presets Deck inside REPORT page */}
                  <div className="space-y-2">
                    <span className="text-[9px] font-bold text-[#1f1d1a]/70 uppercase block">1-CLICK INCIDENT PRESETS:</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateType('weather');
                          setDescription('Sudden rainstorm on exterior location set.');
                          setDelayMinutes(60);
                          setActivePreset('rain');
                        }}
                        className={`py-1.5 px-1.5 rounded text-[10px] font-bold border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                          activePreset === 'rain'
                            ? 'bg-[#1f1d1a] text-[#f4f0ea] border-[#1f1d1a]'
                            : 'bg-[#ebe6dc] text-[#1f1d1a] border-[#d4cebe]'
                        }`}
                      >
                        <CloudRain className="w-3 h-3" />
                        <span>RAIN</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUpdateType('equipment_failure');
                          setDescription('Main generator failure on Scene 14 setup.');
                          setDelayMinutes(45);
                          setActivePreset('eq');
                        }}
                        className={`py-1.5 px-1.5 rounded text-[10px] font-bold border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                          activePreset === 'eq'
                            ? 'bg-[#1f1d1a] text-[#f4f0ea] border-[#1f1d1a]'
                            : 'bg-[#ebe6dc] text-[#1f1d1a] border-[#d4cebe]'
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>EQ.</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUpdateType('location_issue');
                          setDescription('Location permit hour constraint.');
                          setDelayMinutes(20);
                          setActivePreset('cnt');
                        }}
                        className={`py-1.5 px-1.5 rounded text-[10px] font-bold border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                          activePreset === 'cnt'
                            ? 'bg-[#1f1d1a] text-[#f4f0ea] border-[#1f1d1a]'
                            : 'bg-[#ebe6dc] text-[#1f1d1a] border-[#d4cebe]'
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>CNT.</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUpdateType('actor_unavailable');
                          setDescription('Lead actor delayed in traffic.');
                          setDelayMinutes(30);
                          setActivePreset('actor');
                        }}
                        className={`py-1.5 px-1.5 rounded text-[10px] font-bold border transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                          activePreset === 'actor'
                            ? 'bg-[#1f1d1a] text-[#f4f0ea] border-[#1f1d1a]'
                            : 'bg-[#ebe6dc] text-[#1f1d1a] border-[#d4cebe]'
                        }`}
                      >
                        <UserX className="w-3 h-3" />
                        <span>ACTOR</span>
                      </button>
                    </div>
                  </div>

                  {/* Set Log Notes Input */}
                  <div className="space-y-1">
                    <label className="block text-[9px] text-[#1f1d1a]/70 font-bold uppercase">SET LOG DESCRIPTION:</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full bg-[#ebe6dc] px-2.5 py-1.5 text-xs text-[#1f1d1a] rounded border border-[#d4cebe] focus:outline-none font-sans font-medium"
                    />
                  </div>

                  {/* Stat Row */}
                  <div className="stat-row pt-1">
                    <div className="stat"><b>{delayMinutes}</b><span>Delay min</span></div>
                    <div className="stat"><b>₹40K</b><span>Cost Est</span></div>
                    <div className="stat"><b>2</b><span>Conflicts</span></div>
                    <div className="stat"><b>1</b><span>Approval</span></div>
                  </div>

                  {/* Camera Lens Dispatch Button (From User HTML Code) */}
                  <div className="lens-wrap pt-2">
                    <div
                      className={`lens ${isFiringLens ? 'firing' : ''}`}
                      onClick={handleDispatchClick}
                    >
                      <div className="glint"></div>
                      <div className="iris" id="iris"></div>
                    </div>
                    <div className="lens-label font-mono font-bold text-xs mt-2 text-[#1f1d1a]">
                      {isSubmitting ? 'DISPATCHING SWARM...' : 'CLICK LENS TO DISPATCH'}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="result-page"
                  initial={{ x: 25, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 25, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
                  className="space-y-4 font-mono"
                >
                  <div className="board-eyebrow text-[10px]">RESULT • LIVE SWARM DELEGATION</div>
                  <div className="board-title text-lg font-bold border-b border-[#1f1d1a]/20 pb-2">
                    Swarm Agent Breakdown
                  </div>

                  <ul className="breakdown">
                    <li>
                      <span className="who">Director</span>
                      <span className="desc">Continuity plan secured</span>
                      <span className="state done">DONE</span>
                    </li>
                    <li>
                      <span className="who">Scheduling</span>
                      <span className="desc">Call sheet reordered to 15:00</span>
                      <span className="state done">DONE</span>
                    </li>
                    <li>
                      <span className="who">Budget</span>
                      <span className="desc">+₹{(decision?.total_cost_impact || 40000).toLocaleString('en-IN')} unit rental</span>
                      <span className="state done">DONE</span>
                    </li>
                    <li>
                      <span className="who">Risk</span>
                      <span className="desc">Weather window, no flag</span>
                      <span className="state monitor">MONITORING</span>
                    </li>
                  </ul>

                  <div className="summary-line font-bold text-xs text-[#7d5420]">
                    Summary: Net delay {delayMinutes}min • Net cost impact ₹{(decision?.total_cost_impact || 40000).toLocaleString('en-IN')} • Conflicts resolved 2/2
                  </div>

                  {/* Rejection Drawer Input */}
                  {showRejectDrawer && (
                    <div className="bg-[#ebe6dc] p-3 rounded border border-[#c62828]/40 space-y-2">
                      <label className="block text-[10px] font-bold text-[#c62828] uppercase">
                        PRODUCER REJECTION FEEDBACK REASON:
                      </label>
                      <textarea
                        value={rejectionNotes}
                        onChange={(e) => setRejectionNotes(e.target.value)}
                        placeholder="Specify reason for rejecting recommendation..."
                        className="w-full bg-[#f4f0ea] p-2 text-xs text-[#1f1d1a] rounded border border-[#d4cebe] focus:outline-none font-sans"
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowRejectDrawer(false)}
                          className="px-2.5 py-1 text-[11px] font-mono font-bold text-[#1f1d1a]/70 hover:underline"
                        >
                          CANCEL
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (decision) onApprove(decision.id, 'reject', rejectionNotes);
                            setShowRejectDrawer(false);
                          }}
                          className="px-3 py-1 text-[11px] font-mono font-bold bg-[#c62828] text-white rounded"
                        >
                          CONFIRM REJECTION
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Decision Action Controls on Result Tab */}
        {activeTab === 'result' && (
          <div className="pt-3 border-t-2 border-[#1f1d1a]/15 space-y-2 font-mono">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => decision && onApprove(decision.id, 'approve')}
                disabled={isActionLoading}
                className="px-3 py-2 rounded text-xs font-mono font-black bg-[#7c9070] text-[#12200f] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow hover:bg-[#6b7f5f] transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 text-[#12200f]" />
                APPROVE
              </button>

              <button
                type="button"
                onClick={() => setShowRejectDrawer(!showRejectDrawer)}
                disabled={isActionLoading}
                className="px-3 py-2 rounded text-xs font-mono font-black bg-transparent border border-[#6b6353] text-[#6b6353] uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-[#1f1d1a]/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <XCircle className="w-4 h-4 text-[#6b6353]" />
                REJECT
              </button>
            </div>

            <button
              type="button"
              onClick={() => decision && onOpenAlternativeModal(decision.id)}
              className="w-full py-2 rounded text-xs font-mono font-bold bg-[#1f1d1a] text-[#f4f0ea] uppercase tracking-wider flex items-center justify-center gap-2 shadow hover:bg-[#2a2723] transition-colors cursor-pointer"
            >
              <Scale className="w-4 h-4 text-[#c08a3e]" />
              COMPARE ALTERNATIVE OPTION SHEET
            </button>

            <button
              type="button"
              onClick={() => decision && onOpenSinglePromptModal && onOpenSinglePromptModal(decision.id)}
              className="w-full py-2 rounded text-xs font-mono font-bold bg-[#d4a359] text-[#1f1d1a] uppercase tracking-wider flex items-center justify-center gap-2 shadow hover:bg-[#c08a3e] transition-colors cursor-pointer"
            >
              <Cpu className="w-4 h-4 text-[#1f1d1a]" />
              BENCHMARK VS NAIVE SINGLE LLM
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

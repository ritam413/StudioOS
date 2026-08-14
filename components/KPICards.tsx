// components/KPICards.tsx
'use client';

import React from 'react';
import { Clock, IndianRupee, ShieldCheck, Activity } from 'lucide-react';

interface KPICardsProps {
  delayMinutes: number;
  totalCostImpact: number;
  confidenceScore: number;
  status: string;
}

export function KPICards({
  delayMinutes,
  totalCostImpact,
  confidenceScore,
  status,
}: KPICardsProps) {
  const confidencePercent = Math.round(confidenceScore * 100);

  return (
    <div className="bronze-card p-3.5 rounded-md border border-[#2b251e] shadow-2xl font-mono space-y-2.5">
      <div className="text-[10px] font-bold text-[#8d8a80] uppercase tracking-widest border-b border-[#221c16] pb-1.5 flex items-center justify-between">
        <span>TELEMETRY METRIC GAUGES</span>
        <span className="text-[#d4a359]">LIVE PANELS</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* KPI 1: Delay */}
        <div className="bronze-inset p-3 rounded border border-[#221c16] space-y-1">
          <div className="flex justify-between items-center text-[10px] text-[#8d8a80] font-bold">
            <span>DELAY</span>
            <Clock className="w-3.5 h-3.5 text-[#d4a359]" />
          </div>
          <div className="text-lg font-black text-[#d4a359] tracking-tight">
            {delayMinutes > 0 ? `${delayMinutes}m` : '0m'}
          </div>
          <div className="text-[9px] text-[#8d8a80] truncate">
            {delayMinutes > 0 ? 'Active Delay' : 'Nominal'}
          </div>
        </div>

        {/* KPI 2: Cost */}
        <div className="bronze-inset p-3 rounded border border-[#221c16] space-y-1">
          <div className="flex justify-between items-center text-[10px] text-[#8d8a80] font-bold">
            <span>COST</span>
            <IndianRupee className="w-3.5 h-3.5 text-[#8faf72]" />
          </div>
          <div className="text-lg font-black text-[#8faf72] tracking-tight">
            ₹{totalCostImpact ? totalCostImpact.toLocaleString('en-IN') : '0'}
          </div>
          <div className="text-[9px] text-[#8d8a80] truncate">
            Rules 2 & 7
          </div>
        </div>

        {/* KPI 3: Confidence */}
        <div className="bronze-inset p-3 rounded border border-[#221c16] space-y-1">
          <div className="flex justify-between items-center text-[10px] text-[#8d8a80] font-bold">
            <span>CONFID</span>
            <ShieldCheck className="w-3.5 h-3.5 text-[#d4a359]" />
          </div>
          <div className="text-lg font-black text-[#d4a359] tracking-tight">
            {confidencePercent}%
          </div>
          <div className="w-full bg-[#1a1612] h-1 rounded-full overflow-hidden mt-1">
            <div className="bg-[#d4a359] h-full" style={{ width: `${confidencePercent}%` }}></div>
          </div>
        </div>

        {/* KPI 4: Approval / Gate */}
        <div className="bronze-inset p-3 rounded border border-[#221c16] space-y-1">
          <div className="flex justify-between items-center text-[10px] text-[#8d8a80] font-bold">
            <span>APPROVAL</span>
            <Activity className="w-3.5 h-3.5 text-[#e05a47]" />
          </div>
          <div className="text-sm font-bold text-[#e8e4d8] tracking-tight uppercase truncate">
            {status ? status.replace('_', ' ') : 'READY'}
          </div>
          <div className="text-[9px] text-[#8faf72] truncate">
            Producer Gate
          </div>
        </div>
      </div>
    </div>
  );
}

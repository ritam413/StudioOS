// components/Header.tsx
'use client';

import React from 'react';
import { Camera, Film } from 'lucide-react';

export function Header() {
  return (
    <header className="w-full bg-[#12100e] border-b-2 border-[#2b251e] sticky top-0 z-40 shadow-2xl font-mono">
      {/* Top Film Sprocket Hole Perforation Strip */}
      <div className="flex justify-between items-center px-4 py-1 border-b border-[#2b251e] bg-[#0d0c0a]/80 overflow-hidden">
        {Array.from({ length: 28 }).map((_, idx) => (
          <div key={idx} className="w-2.5 h-1.5 bg-[#1a1612] border border-[#2b251e] rounded-xs shrink-0 mx-1"></div>
        ))}
      </div>

      {/* Main Header Contents */}
      <div className="px-4 sm:px-6 py-2.5 flex items-center justify-between">
        {/* Left: StudioOS Branding */}
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded bg-[#1a1612] border border-[#d4a359]/40 flex items-center justify-center text-[#d4a359]">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-wider text-[#e8e4d8] uppercase font-display">
              Studio<span className="text-[#d4a359]">OS</span>
            </h1>
          </div>
        </div>

        {/* Center: Production Title "Dune" */}
        <div className="flex items-center gap-2 bg-[#1a1612] px-4 py-1 rounded border border-[#2b251e]">
          <Film className="w-4 h-4 text-[#d4a359]" />
          <span className="text-sm font-black tracking-widest text-[#d4a359] uppercase font-display">
            DUNE
          </span>
          <span className="text-[10px] text-[#8d8a80] ml-1">PRINCIPAL PHOTOGRAPHY</span>
        </div>

        {/* Right: Camera Film Metadata */}
        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 text-[#8d8a80] bg-[#0d0c0a] px-3 py-1 rounded border border-[#2b251e]">
            <span>24 FPS</span>
            <span className="text-[#2b251e]">|</span>
            <span className="text-[#d4a359] font-bold">ISO 800</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#d4a359]/10 text-[#d4a359] border border-[#d4a359]/30 text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-[#d4a359] animate-pulse"></span>
            <span>LIVE</span>
          </div>
        </div>
      </div>
    </header>
  );
}

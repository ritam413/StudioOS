// components/DepartmentUpdateForm.tsx
'use client';

import React, { useState } from 'react';
import { CloudRain, Zap, ShieldAlert, UserX, Send } from 'lucide-react';

interface DepartmentUpdateFormProps {
  onSubmitEvent: (eventData: {
    production_id: string;
    department_id: string;
    scene_id: string;
    update_type: string;
    description: string;
    delay_minutes: number;
  }) => Promise<void>;
  isSubmitting: boolean;
  onTriggerFlash?: () => void;
}

export function DepartmentUpdateForm({
  onSubmitEvent,
  isSubmitting,
  onTriggerFlash,
}: DepartmentUpdateFormProps) {
  const [updateType, setUpdateType] = useState('equipment_failure');
  const [description, setDescription] = useState('Generator failure on interior tracking shot. Key lights down.');
  const [delayMinutes, setDelayMinutes] = useState(45);
  const [activePreset, setActivePreset] = useState<string>('eq');

  const triggerDispatch = (type: string, desc: string, delay: number, presetId?: string) => {
    if (onTriggerFlash) {
      onTriggerFlash();
    }
    if (presetId) setActivePreset(presetId);
    
    onSubmitEvent({
      production_id: '11111111-1111-1111-1111-111111111111',
      department_id: '22222222-2222-2222-2222-222222222222',
      scene_id: '55555555-5555-5555-5555-555555555515',
      update_type: type,
      description: desc,
      delay_minutes: delay,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerDispatch(updateType, description, Number(delayMinutes));
  };

  return (
    <div className="bronze-card p-4 rounded-md border border-[#2b251e] shadow-2xl space-y-3 font-mono relative">
      {/* Top Camera Flash Lens Element (From Sketch) */}
      <div className="flex justify-center -mt-8 mb-1">
        <div className="camera-lens-element flex items-center justify-center shadow-2xl">
          <div className="w-4 h-4 rounded-full bg-[#ffffff] opacity-90 animate-pulse"></div>
        </div>
      </div>

      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-[#221c16] pb-2">
        <h2 className="text-xs font-black text-[#e8e4d8] uppercase tracking-wider font-display">
          REPORT / INCIDENT PRE
        </h2>
        <span className="text-[10px] text-[#d4a359]">DISPATCH DECK</span>
      </div>

      {/* Preset Selector Buttons: rain, eq, cnt, actor */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setUpdateType('weather');
            setDescription('Sudden rainstorm on exterior set.');
            setDelayMinutes(60);
            triggerDispatch('weather', 'Sudden rainstorm on exterior set.', 60, 'rain');
          }}
          disabled={isSubmitting}
          className={`py-1.5 px-2 rounded text-[11px] font-bold border transition-all text-center cursor-pointer flex items-center justify-center gap-1 ${
            activePreset === 'rain'
              ? 'bg-[#d4a359] text-black border-[#d4a359]'
              : 'bg-[#1a1612] text-[#e8e4d8] border-[#2b251e] hover:border-[#d4a359]'
          }`}
        >
          <CloudRain className="w-3 h-3" />
          <span>RAIN</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setUpdateType('equipment_failure');
            setDescription('Main generator failure on Scene 15 set.');
            setDelayMinutes(45);
            triggerDispatch('equipment_failure', 'Main generator failure on Scene 15 set.', 45, 'eq');
          }}
          disabled={isSubmitting}
          className={`py-1.5 px-2 rounded text-[11px] font-bold border transition-all text-center cursor-pointer flex items-center justify-center gap-1 ${
            activePreset === 'eq'
              ? 'bg-[#d4a359] text-black border-[#d4a359]'
              : 'bg-[#1a1612] text-[#e8e4d8] border-[#2b251e] hover:border-[#d4a359]'
          }`}
        >
          <Zap className="w-3 h-3" />
          <span>EQ.</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setUpdateType('location_issue');
            setDescription('Location constraint on permit hours.');
            setDelayMinutes(20);
            triggerDispatch('location_issue', 'Location constraint on permit hours.', 20, 'cnt');
          }}
          disabled={isSubmitting}
          className={`py-1.5 px-2 rounded text-[11px] font-bold border transition-all text-center cursor-pointer flex items-center justify-center gap-1 ${
            activePreset === 'cnt'
              ? 'bg-[#d4a359] text-black border-[#d4a359]'
              : 'bg-[#1a1612] text-[#e8e4d8] border-[#2b251e] hover:border-[#d4a359]'
          }`}
        >
          <ShieldAlert className="w-3 h-3" />
          <span>CNT.</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setUpdateType('actor_unavailable');
            setDescription('Lead actor stuck in traffic.');
            setDelayMinutes(30);
            triggerDispatch('actor_unavailable', 'Lead actor stuck in traffic.', 30, 'actor');
          }}
          disabled={isSubmitting}
          className={`py-1.5 px-2 rounded text-[11px] font-bold border transition-all text-center cursor-pointer flex items-center justify-center gap-1 ${
            activePreset === 'actor'
              ? 'bg-[#d4a359] text-black border-[#d4a359]'
              : 'bg-[#1a1612] text-[#e8e4d8] border-[#2b251e] hover:border-[#d4a359]'
          }`}
        >
          <UserX className="w-3 h-3" />
          <span>ACTOR</span>
        </button>
      </div>

      {/* Manual Input Fields: District/Dept, Est Time, Onset Explain */}
      <form onSubmit={handleSubmit} className="space-y-2.5 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[9px] text-[#8d8a80] uppercase mb-0.5 font-bold">DISTRICT / DEPT</label>
            <select
              value={updateType}
              onChange={(e) => {
                setUpdateType(e.target.value);
                setActivePreset('');
              }}
              className="w-full bronze-inset px-2.5 py-1.5 text-xs text-[#e8e4d8] focus:outline-none focus:border-[#d4a359] rounded border border-[#221c16]"
            >
              <option value="equipment_failure">Equipment</option>
              <option value="actor_unavailable">Actor</option>
              <option value="weather">Weather</option>
              <option value="location_issue">Location</option>
            </select>
          </div>

          <div>
            <label className="block text-[9px] text-[#8d8a80] uppercase mb-0.5 font-bold">EST TIME (MINS)</label>
            <input
              type="number"
              value={delayMinutes}
              onChange={(e) => {
                setDelayMinutes(Number(e.target.value));
                setActivePreset('');
              }}
              className="w-full bronze-inset px-2.5 py-1.5 text-xs text-[#d4a359] font-bold focus:outline-none focus:border-[#d4a359] rounded border border-[#221c16]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[9px] text-[#8d8a80] uppercase mb-0.5 font-bold">ONSET EXPLAIN</label>
          <input
            type="text"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setActivePreset('');
            }}
            placeholder="Describe incident on set..."
            className="w-full bronze-inset px-2.5 py-1.5 text-xs text-[#e8e4d8] focus:outline-none focus:border-[#d4a359] rounded border border-[#221c16]"
          />
        </div>

        {/* Action Button: Dispatch > with takeoff ease motion */}
        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="takeoff-btn px-5 py-2 rounded text-xs font-mono font-black bg-[#d4a359] text-black uppercase tracking-widest flex items-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>DISPATCHING...</span>
            ) : (
              <>
                <span>DISPATCH</span>
                <Send className="w-3.5 h-3.5 text-black" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

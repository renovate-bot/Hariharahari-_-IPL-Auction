'use client';

import React from 'react';
import { X, Shield } from 'lucide-react';
import { PurseLeaderboard } from './PurseLeaderboard';
import { FranchiseCode } from '@/types/auction';

interface TeamsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  speakingFranchises?: Set<FranchiseCode>;
}

export const TeamsDrawer: React.FC<TeamsDrawerProps> = ({ isOpen, onClose, speakingFranchises }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#0B1437]/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
      />

      {/* Drawer Panel */}
      <div className="absolute inset-y-0 left-0 w-full max-w-md bg-white border-r border-slate-200 shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200 text-[#0B1437]">
        {/* Header */}
        <div className="h-14 border-b border-slate-200 px-4 flex items-center justify-between shrink-0 bg-white relative">
          <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg ipl-gold-gradient border border-[#C59B38] text-[#0B1437] flex items-center justify-center shadow-sm">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wide">
                Franchise Purses & Squads
              </h2>
              <p className="text-[10px] text-[#475569]">10 IPL Franchises • Live Purse & Squad</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#F4F6FA]">
          <PurseLeaderboard speakingFranchises={speakingFranchises} />
        </div>
      </div>
    </div>
  );
};

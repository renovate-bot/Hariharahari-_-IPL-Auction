'use client';

import React, { useState } from 'react';
import { Layers, Star, Play, X, Sparkles, Lock, SlidersHorizontal } from 'lucide-react';
import { AuctionPoolMode, Player } from '@/types/auction';
import { applyAcceleratedGroupingForShortlist, getOrderedSetsForPool } from '@/lib/setUtils';

export interface PoolLaunchModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  allPlayers: Player[];
  initialMode?: AuctionPoolMode;
  title?: string;
  confirmLabel?: string;
  onConfirm: (poolMode: AuctionPoolMode) => Promise<void> | void;
  onOpenPoolDrawer?: () => void;
}

export const PoolLaunchModeModal: React.FC<PoolLaunchModeModalProps> = ({
  isOpen,
  onClose,
  allPlayers,
  initialMode = 'FULL',
  title = 'Select Auction Pool Mode',
  confirmLabel = 'Launch Auction',
  onConfirm,
  onOpenPoolDrawer,
}) => {
  const shortlistedPlayers = allPlayers.filter((p) => !!p.isShortlisted);
  const fullSets = getOrderedSetsForPool(allPlayers);
  const shortlistedSets =
    shortlistedPlayers.length > 0
      ? getOrderedSetsForPool(applyAcceleratedGroupingForShortlist(shortlistedPlayers))
      : [];

  const canUseShortlisted = shortlistedPlayers.length > 0;
  const [selectedMode, setSelectedMode] = useState<AuctionPoolMode>(
    initialMode === 'SHORTLISTED' && canUseShortlisted ? 'SHORTLISTED' : 'FULL'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const effectiveMode: AuctionPoolMode =
    selectedMode === 'SHORTLISTED' && canUseShortlisted ? 'SHORTLISTED' : 'FULL';

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm(effectiveMode);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0B1437]/45 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white border-2 border-[#DFC98E] rounded-2xl shadow-2xl overflow-hidden text-[#0B1437]">
        {/* Header */}
        <div className="p-5 bg-white border-b border-slate-200 flex items-center justify-between relative">
          <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
          <div>
            <span className="text-[10px] font-display font-bold uppercase tracking-widest text-[#8A6518] block">
              TATA IPL 2027 • POOL QUEUE SELECTION
            </span>
            <h2 className="text-lg font-display font-black text-[#0B1437] uppercase tracking-wide flex items-center gap-2 mt-0.5">
              <Sparkles className="w-5 h-5 text-[#A67C23]" />
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#475569] hover:text-[#0B1437] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two Mode Cards */}
        <div className="p-5 space-y-3 bg-[#F6F8FC]">
          {/* Option 1: Full Uploaded List */}
          <button
            type="button"
            onClick={() => setSelectedMode('FULL')}
            className={`w-full text-left p-4 rounded-xl border-2 transition cursor-pointer flex items-start justify-between gap-3 ${
              effectiveMode === 'FULL'
                ? 'bg-[#FAF7EF] border-[#C59B38] shadow-md'
                : 'bg-white border-slate-200 hover:border-[#DFC98E]'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  effectiveMode === 'FULL'
                    ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38]'
                    : 'bg-slate-100 text-[#A67C23] border-slate-200'
                }`}
              >
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wide">
                    Full Uploaded List
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#DFC98E] text-[#8A6518] text-[11px] font-bold">
                    All {allPlayers.length} Players
                  </span>
                </div>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  Auctions every uploaded player across all {fullSets.length} sets in strict order (
                  {fullSets[0]?.setCode || 'BA1'} → {fullSets[fullSets.length - 1]?.setCode || 'ACC-USP'}).
                </p>
              </div>
            </div>
            <div
              className={`w-5 h-5 rounded-full border-2 mt-1 shrink-0 flex items-center justify-center ${
                effectiveMode === 'FULL' ? 'border-[#C59B38] bg-[#C59B38]' : 'border-slate-300'
              }`}
            >
              {effectiveMode === 'FULL' && <span className="w-2 h-2 rounded-full bg-white" />}
            </div>
          </button>

          {/* Option 2: Shortlisted Players Only */}
          <div
            className={`w-full rounded-xl border-2 transition ${
              !canUseShortlisted
                ? 'bg-slate-100 border-slate-200'
                : effectiveMode === 'SHORTLISTED'
                ? 'bg-[#FAF7EF] border-[#C59B38] shadow-md'
                : 'bg-white border-slate-200 hover:border-[#DFC98E]'
            }`}
          >
            <button
              type="button"
              disabled={!canUseShortlisted}
              onClick={() => canUseShortlisted && setSelectedMode('SHORTLISTED')}
              className={`w-full text-left p-4 flex items-start justify-between gap-3 ${
                !canUseShortlisted ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    !canUseShortlisted
                      ? 'bg-slate-200 text-slate-400 border-slate-300'
                      : effectiveMode === 'SHORTLISTED'
                      ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38]'
                      : 'bg-slate-100 text-[#A67C23] border-slate-200'
                  }`}
                >
                  {canUseShortlisted ? (
                    <Star className="w-5 h-5 fill-current" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wide">
                      Shortlisted Players Only
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                        canUseShortlisted
                          ? 'bg-white border-[#DFC98E] text-[#8A6518]'
                          : 'bg-slate-200 border-slate-300 text-[#475569]'
                      }`}
                    >
                      {shortlistedPlayers.length} Shortlisted Players
                    </span>
                  </div>
                  {canUseShortlisted ? (
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                      Runs only your {shortlistedPlayers.length} starred players across{' '}
                      {shortlistedSets.length} active set{shortlistedSets.length === 1 ? '' : 's'} (
                      {shortlistedSets.map((s) => s.setCode).slice(0, 4).join(' → ')}
                      {shortlistedSets.length > 4 ? ' …' : ''}), keeping original Set numbers &amp;
                      random draw within each set.
                    </p>
                  ) : (
                    <p className="text-xs text-[#8A6518] mt-1 font-semibold">
                      Star players in Auction Pool first to enable Shortlisted Players Only mode.
                    </p>
                  )}
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full border-2 mt-1 shrink-0 flex items-center justify-center ${
                  effectiveMode === 'SHORTLISTED'
                    ? 'border-[#C59B38] bg-[#C59B38]'
                    : 'border-slate-300'
                }`}
              >
                {effectiveMode === 'SHORTLISTED' && (
                  <span className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
            </button>

            {onOpenPoolDrawer && (
              <div className="px-4 pb-3 pt-2 flex items-center justify-between border-t border-slate-200">
                <span className="text-[11px] text-[#475569]">
                  {canUseShortlisted
                    ? `${shortlistedPlayers.length} players currently starred`
                    : 'No players starred yet'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPoolDrawer();
                  }}
                  className="text-xs font-bold text-[#8A6518] hover:text-[#6B4D10] flex items-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Edit Shortlist in Auction Pool</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || allPlayers.length === 0}
            className="ipl-slant ipl-gold-gradient border border-[#B45309] hover:brightness-105 disabled:opacity-40 text-[#0B1437] font-display font-black px-5 py-2.5 text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 shadow-md cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isSubmitting ? 'Launching...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

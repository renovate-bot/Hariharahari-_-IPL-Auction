'use client';

import React, { useState } from 'react';
import {
  Swords,
  Hand,
  LogOut,
  Gavel,
  Sparkles,
  Trophy,
  X,
  ArrowUpRight,
  Mic,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISES } from '@/data/franchises';
import { FranchiseCode, HandRaiseEntry } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { getNextBidAmount } from '@/server/rules';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { AudioEqualizer } from '@/components/common/AudioEqualizer';
import { getFranchiseTheme } from '@/lib/franchiseThemes';

interface BattlefieldPanelProps {
  speakingFranchises: Set<FranchiseCode>;
  onOpenAwardModal?: () => void;
}

export const BattlefieldPanel: React.FC<BattlefieldPanelProps> = ({
  speakingFranchises,
  onOpenAwardModal,
}) => {
  const {
    room,
    userId,
    franchiseCode,
    launchBattlefield,
    battlefieldDropOut,
    battlefieldBid,
    closeBattlefield,
    hammerSold,
  } = useAuctionStore();

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!room) return null;

  // Strict reactive role check
  const isAuctioneer = !!userId && room.auctioneerId === userId;
  const activePlayer = room.activePlayer;
  const queue: HandRaiseEntry[] = [...(room.handRaiseQueue || [])].sort(
    (a, b) => a.sequenceOrder - b.sequenceOrder
  );
  const battlefield = room.battlefield || {
    isActive: false,
    contenders: [],
    eliminatedTeams: [],
  };

  const hasBids = !!room.highestBidderTeam && room.currentBid > 0;
  const nextBidLakhs = activePlayer
    ? getNextBidAmount(room.currentBid || 0, hasBids, activePlayer.basePrice)
    : 0;

  const showError = (msg?: string) => {
    if (!msg) return;
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(null), 3500);
  };

  const handleLaunchBattlefield = async () => {
    setBusyAction('launch');
    setErrorBanner(null);
    try {
      const res = await launchBattlefield();
      if (!res.success) showError(res.error);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDropOut = async (teamCode: FranchiseCode) => {
    setBusyAction(`drop_${teamCode}`);
    setErrorBanner(null);
    try {
      const res = await battlefieldDropOut(teamCode);
      if (!res.success) showError(res.error);
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogBid = async (teamCode?: FranchiseCode) => {
    setBusyAction(`bid_${teamCode || 'auto'}`);
    setErrorBanner(null);
    try {
      const res = await battlefieldBid(teamCode);
      if (!res.success) showError(res.error);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCloseBattlefield = async () => {
    setBusyAction('close');
    setErrorBanner(null);
    try {
      const res = await closeBattlefield();
      if (!res.success) showError(res.error);
    } finally {
      setBusyAction(null);
    }
  };

  const isSingleSurvivor =
    battlefield.isActive && battlefield.contenders.length === 1 && queue.length === 0;

  // Resolve next alternating Battlefield team (Team A -> Team B -> Team A)
  const contenders = battlefield.contenders || [];
  const nextBiddingContender = (() => {
    if (!battlefield.isActive || contenders.length === 0) return null;
    if (!hasBids) return contenders[0];
    if (contenders.length >= 2) {
      return room.highestBidderTeam === contenders[0].teamCode
        ? contenders[1]
        : contenders[0];
    }
    return contenders[0];
  })();

  const isSingleContenderAlreadyLeading =
    contenders.length === 1 &&
    !!nextBiddingContender &&
    hasBids &&
    room.highestBidderTeam === nextBiddingContender.teamCode;

  const nextTeamState = nextBiddingContender
    ? room.teams[nextBiddingContender.teamCode]
    : null;
  const maxSquad = room.settings?.maxSquadSize || 25;
  const maxOverseas = room.settings?.maxOverseas || 8;
  const hasPurseForNext = (nextTeamState?.remainingPurse || 0) >= nextBidLakhs;
  const hasSlotForNext = (nextTeamState?.squad?.length || 0) < maxSquad;
  const hasOsForNext =
    !activePlayer?.isOverseas || (nextTeamState?.overseasCount || 0) < maxOverseas;
  const nextTeamIneligibleReason = !nextBiddingContender
    ? null
    : !hasPurseForNext
    ? `${nextBiddingContender.teamCode} purse too low (${formatIndianCurrency(nextTeamState?.remainingPurse || 0)})`
    : !hasSlotForNext
    ? `${nextBiddingContender.teamCode} squad full (${maxSquad}/${maxSquad})`
    : !hasOsForNext
    ? `${nextBiddingContender.teamCode} overseas limit reached (${maxOverseas}/${maxOverseas})`
    : null;
  const canPlaceUnifiedBid =
    !!nextBiddingContender &&
    !isSingleContenderAlreadyLeading &&
    !nextTeamIneligibleReason &&
    !room.isAuctionPaused &&
    !busyAction;
  const nextTeamTheme = nextBiddingContender
    ? getFranchiseTheme(nextBiddingContender.teamCode)
    : null;

  return (
    <div className="h-full ipl-broadcast-panel rounded-2xl p-3 flex flex-col gap-2.5 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2 shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {battlefield.isActive ? (
            <Swords className="w-4 h-4 text-[#A67C23] shrink-0 animate-pulse" />
          ) : (
            <Hand className="w-4 h-4 text-[#A67C23] shrink-0" />
          )}
          <h3 className="font-display font-black text-xs sm:text-sm tracking-wider uppercase text-[#0B1437] truncate">
            {battlefield.isActive ? 'Voice Battlefield (1v1)' : 'Hand-Raise Queue'}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {battlefield.isActive && isAuctioneer && (
            <button
              type="button"
              onClick={handleCloseBattlefield}
              disabled={busyAction === 'close'}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 text-[10px] font-display font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
              title="Return contenders to waiting queue"
            >
              <X className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          <span className="bg-slate-100 text-[#0B1437] border border-slate-200 font-display text-[11px] font-black px-2.5 py-0.5 rounded uppercase tracking-wider shadow-sm">
            #{queue.length} Waiting
          </span>
        </div>
      </div>

      {errorBanner && (
        <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-semibold shrink-0">
          {errorBanner}
        </div>
      )}

      {/* BODY: Active Battlefield + Waiting Queue */}
      <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-0.5">
        {/* 1. ACTIVE BATTLEFIELD CONTENDERS */}
        {battlefield.isActive && battlefield.contenders.length > 0 && (
          <div className="bg-white border-2 border-[#DFC98E] rounded-xl p-2.5 flex flex-col gap-2 shadow-[0_8px_22px_rgba(197,155,56,0.1)] shrink-0 relative">
            <div className="flex items-center justify-between text-[10px] font-display font-black uppercase tracking-widest text-[#8A6518]">
              <span className="flex items-center gap-1">
                <Mic className="w-3 h-3 text-emerald-600 animate-pulse" />
                LIVE VOICE CONTENDERS
              </span>
              {isSingleSurvivor && (
                <span className="bg-emerald-600 text-white px-1.5 py-0.2 rounded text-[9px] font-black">
                  LAST STANDING
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {battlefield.contenders.map((contender, idx) => {
                const franchise = FRANCHISES[contender.teamCode];
                const teamState = room.teams[contender.teamCode];
                const isSpeaking = speakingFranchises.has(contender.teamCode);
                const isHighest = room.highestBidderTeam === contender.teamCode;
                const isNextUp = nextBiddingContender?.teamCode === contender.teamCode && !isSingleContenderAlreadyLeading;
                const canDropOut = isAuctioneer || franchiseCode === contender.teamCode;

                return (
                  <React.Fragment key={contender.teamCode}>
                    {idx === 1 && (
                      <div className="flex items-center justify-center gap-2 -my-1">
                        <div className="h-px flex-1 bg-[#DFC98E]" />
                        <span className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-[10px] px-2.5 py-0.2 shadow-sm">
                          VS
                        </span>
                        <div className="h-px flex-1 bg-[#DFC98E]" />
                      </div>
                    )}

                    <div
                      className={`rounded-xl border-2 p-2.5 transition-all relative overflow-hidden ${
                        isSpeaking
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400 shadow-sm'
                          : isHighest
                          ? 'bg-[#FAF7EF] border-[#C59B38] ring-1 ring-[#DFC98E] shadow-sm'
                          : isNextUp
                          ? 'bg-white border-[#DFC98E] shadow-sm'
                          : 'bg-white border-slate-200 shadow-sm'
                      }`}
                    >
                      <div
                        className="absolute left-0 top-0 bottom-0 w-1.5"
                        style={{ backgroundColor: franchise.primaryColor }}
                      />
                      {/* Top Strip: Franchise Logo, Name, Purse, Drop Out */}
                      <div className="flex items-center justify-between gap-2 pl-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <FranchiseLogo code={contender.teamCode} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wide">
                                {franchise.shortName}
                              </span>
                              <span className="text-[9px] font-mono text-[#8A6518] bg-[#FAF7EF] border border-[#DFC98E] px-1 rounded font-bold">
                                #{contender.sequenceOrder}
                              </span>
                              {isHighest && (
                                <span className="ipl-gold-gradient text-[#0B1437] font-display font-black text-[9px] px-1.5 rounded uppercase flex items-center gap-0.5">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  HIGHEST
                                </span>
                              )}
                              {isNextUp && !isHighest && (
                                <span className="bg-[#0B1437] text-white font-display font-black text-[9px] px-1.5 rounded uppercase">
                                  NEXT TURN
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-[#475569]">
                              <span className="truncate">{contender.userName}</span>
                              <span>•</span>
                              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                                {teamState ? formatIndianCurrency(teamState.remainingPurse) : '₹0'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isSpeaking && (
                            <span
                              className="bg-emerald-100 border border-emerald-400 px-1.5 py-0.5 rounded flex items-center gap-1"
                              title="Team speaking on voice"
                            >
                              <AudioEqualizer />
                            </span>
                          )}

                          {canDropOut && (
                            <button
                              type="button"
                              onClick={() => handleDropOut(contender.teamCode)}
                              disabled={busyAction === `drop_${contender.teamCode}`}
                              className="min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white border border-rose-500 font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-50 shadow-sm"
                              title="Bow out of this player's bidding battle (auto-promotes next team from queue)"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Out</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* SINGLE UNIFIED BID BUTTON (Auto-Alternates Team A <-> Team B) */}
            {isAuctioneer && activePlayer && nextBiddingContender && nextTeamTheme && (
              <div className="pt-1 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLogBid(nextBiddingContender.teamCode)}
                  disabled={!canPlaceUnifiedBid}
                  style={{
                    background: canPlaceUnifiedBid
                      ? nextTeamTheme.bannerGradient
                      : 'linear-gradient(90deg, #E2E8F0 0%, #CBD5E1 100%)',
                    color: canPlaceUnifiedBid ? nextTeamTheme.textColor : '#475569',
                  }}
                  className="ipl-slant w-full min-h-[48px] py-2.5 px-4 font-display font-black text-sm sm:text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg border border-slate-300 hover:brightness-105 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title={
                    nextTeamIneligibleReason
                      ? nextTeamIneligibleReason
                      : isSingleContenderAlreadyLeading
                      ? `${nextBiddingContender.teamCode} already holds the highest bid`
                      : `Score ${formatIndianCurrency(nextBidLakhs)} bid for ${nextBiddingContender.teamCode}`
                  }
                >
                  <FranchiseLogo code={nextBiddingContender.teamCode} size="xs" />
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    {isSingleContenderAlreadyLeading
                      ? `LEADING • ${nextBiddingContender.teamCode}`
                      : `BID ${formatIndianCurrency(nextBidLakhs)} • ${nextBiddingContender.teamCode}`}
                  </span>
                </button>

                {nextTeamIneligibleReason && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#FAF7EF] border border-[#DFC98E] text-[#8A6518] text-[10px] font-semibold text-center leading-snug">
                    {nextTeamIneligibleReason} — click <strong>Out</strong> on {nextBiddingContender.teamCode}
                    {queue.length > 0 ? ` to promote #${queue[0].sequenceOrder} (${queue[0].teamCode}).` : '.'}
                  </div>
                )}
              </div>
            )}

            {/* Single Survivor Action for Auctioneer */}
            {isSingleSurvivor && isAuctioneer && activePlayer && (
              <button
                type="button"
                onClick={() => {
                  const survivor = battlefield.contenders[0];
                  if (room.highestBidderTeam === survivor.teamCode && room.currentBid > 0) {
                    hammerSold({
                      winningTeam: survivor.teamCode,
                      finalPrice: room.currentBid,
                    });
                  } else if (onOpenAwardModal) {
                    onOpenAwardModal();
                  }
                }}
                className="w-full min-h-[44px] ipl-slant bg-gradient-to-r from-emerald-600 to-emerald-500 hover:brightness-110 text-white font-display font-black text-xs py-2 px-3 uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md cursor-pointer mt-0.5"
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>
                  Hammer SOLD to {battlefield.contenders[0].teamCode}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Auctioneer Trigger Button to Launch Battlefield / Fill Open Slot */}
        {isAuctioneer &&
          activePlayer &&
          queue.length > 0 &&
          (!battlefield.isActive || battlefield.contenders.length < 2) && (
            <button
              type="button"
              onClick={handleLaunchBattlefield}
              disabled={busyAction === 'launch'}
              className="w-full min-h-[44px] ipl-slant ipl-gold-gradient border border-[#C59B38] hover:brightness-105 disabled:opacity-50 text-[#0B1437] font-display font-black text-xs py-2.5 px-3 uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(197,155,56,0.2)] cursor-pointer shrink-0 transition"
            >
              <Swords className="w-4 h-4" />
              <span>
                {battlefield.isActive
                  ? `Bring Next Contender (#1 ${queue[0]?.teamCode})`
                  : queue.length >= 2
                  ? `Launch Battlefield (${queue[0]?.teamCode} vs ${queue[1]?.teamCode})`
                  : `Send ${queue[0]?.teamCode} to Battlefield`}
              </span>
            </button>
          )}

        {/* 2. INCREMENTAL HAND-RAISE QUEUE LIST */}
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-widest text-[#8A6518] px-0.5 shrink-0">
            <span>
              {battlefield.isActive ? 'UP NEXT IN QUEUE (AUTO-PROMOTES)' : 'ORDERED HAND-RAISE QUEUE'}
            </span>
            {room.handRaiseCounter > 0 && (
              <span className="font-mono text-[#8A6518]">Seq #{room.handRaiseCounter}</span>
            )}
          </div>

          {queue.length === 0 ? (
            <div className="flex-1 min-h-[96px] rounded-xl bg-slate-50 border border-dashed border-slate-300 p-4 flex flex-col items-center justify-center text-center gap-1.5">
              <Hand className="w-5 h-5 text-[#A67C23]/80" />
              <p className="text-xs font-display font-bold uppercase tracking-wider text-[#0B1437]">
                {battlefield.isActive ? 'Waiting queue empty' : 'No hands raised yet'}
              </p>
              <p className="text-[11px] text-[#475569] font-sans leading-snug max-w-[220px]">
                {activePlayer
                  ? 'Franchises tap Raise Hand below to queue #1, #2, #3... for bidding.'
                  : 'Awaiting next player on the auction block.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 overflow-y-auto pr-0.5">
              {queue.map((entry, idx) => {
                const franchise = FRANCHISES[entry.teamCode];
                const teamState = room.teams[entry.teamCode];
                const isSpeaking = speakingFranchises.has(entry.teamCode);
                const queueRank = idx + 1;
                const isTopTwo = !battlefield.isActive && queueRank <= 2;

                return (
                  <div
                    key={`${entry.teamCode}-${entry.sequenceOrder}`}
                    className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 transition-all ${
                      isSpeaking
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400 shadow-sm'
                        : isTopTwo
                        ? 'bg-[#FAF7EF] border-[#DFC98E] shadow-sm'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-6 h-6 rounded-lg font-display font-black text-xs flex items-center justify-center shrink-0 ${
                          isTopTwo
                            ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] shadow-sm'
                            : 'bg-white text-[#8A6518] border border-slate-200'
                        }`}
                        title={`Queue Position #${queueRank} (Atomic Sequence #${entry.sequenceOrder})`}
                      >
                        #{queueRank}
                      </div>

                      <FranchiseLogo code={entry.teamCode} size="xs" />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-black text-xs text-[#0B1437] uppercase tracking-wide">
                            {franchise.shortName}
                          </span>
                          <span className="text-[9px] font-mono text-[#8A6518]">
                            (Seq #{entry.sequenceOrder})
                          </span>
                        </div>
                        <span className="text-[10px] text-[#475569] truncate block">
                          {entry.userName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isSpeaking && <AudioEqualizer />}
                      <span className="font-mono font-bold text-[11px] text-emerald-700 tabular-nums">
                        {teamState ? formatIndianCurrency(teamState.remainingPurse) : '₹0'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

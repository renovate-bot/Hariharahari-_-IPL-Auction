'use client';

import React, { useState, useEffect } from 'react';
import {
  Flame,
  Gavel,
  Dice5,
  Layers,
  UserPlus,
  Radio,
  Plane,
  Sparkles,
  Trophy,
  Shield,
  Play,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISES } from '@/data/franchises';
import { formatIndianCurrency } from '@/lib/utils';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { getFranchiseTheme, BroadcastCricketSilhouette } from '@/lib/franchiseThemes';
import {
  formatSetLabel,
  getActiveQueuePlayersForRoom,
  getOrderedSetsForPool,
  isAcceleratedSet,
  isUnsoldRoundSet,
  normalizeSetCode,
} from '@/lib/setUtils';
import {
  playGavelHammer,
} from '@/lib/auctionSounds';

interface HeroPlayerStageProps {
  onOpenCatalog?: () => void;
  onOpenCustomPlayer?: () => void;
  onConcludeAuction?: () => void;
}

export const HeroPlayerStage: React.FC<HeroPlayerStageProps> = ({
  onOpenCatalog,
  onOpenCustomPlayer,
  onConcludeAuction,
}) => {
  const { room, userId, startAuction, startNextSet, nominateNext, openUnsoldShortlist } = useAuctionStore();

  // Strict single-authoritative reactive role check
  const isAuctioneer = !!userId && room?.auctioneerId === userId;

  const [isDrawing, setIsDrawing] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const activePlayer = room?.activePlayer;
  const highestTeam = room?.highestBidderTeam ? FRANCHISES[room.highestBidderTeam] : null;
  const franchiseTheme = getFranchiseTheme(room?.highestBidderTeam);

  // Check if player was just hammered
  const lastAction = room?.lastActionMessage || '';
  const isJustSold =
    room?.phase === 'SOLD' ||
    (lastAction.includes('SOLD to') && lastAction.includes(activePlayer?.name || '---'));
  const isJustUnsold =
    room?.phase === 'UNSOLD' ||
    (lastAction.includes('UNSOLD') && lastAction.includes(activePlayer?.name || '---'));

  // Audio: play pure wooden gavel hammer strike on sold or unsold hammer down
  const hasHammeredRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (!activePlayer) return;
    const hammerKey = `${activePlayer.id}-${isJustSold ? 'SOLD' : isJustUnsold ? 'UNSOLD' : 'NONE'}`;
    if ((isJustSold || isJustUnsold) && hasHammeredRef.current !== hammerKey) {
      hasHammeredRef.current = hammerKey;
      playGavelHammer();
    }
  }, [isJustSold, isJustUnsold, activePlayer?.id]);

  // Paddle-Raise Feed: Last 4 bids for active player
  const recentBids = (room?.bidHistory || [])
    .filter((b) => !b.playerId || b.playerId === activePlayer?.id)
    .slice(0, 4);

  const activePoolPlayers = getActiveQueuePlayersForRoom(room);

  const orderedSets =
    room?.orderedSets && room.orderedSets.length > 0
      ? room.orderedSets
      : getOrderedSetsForPool(activePoolPlayers);
  const currentSetIndex = Math.max(
    0,
    Math.min(room?.currentSetIndex ?? 0, Math.max(0, orderedSets.length - 1))
  );
  const activeSet = orderedSets[currentSetIndex] || null;
  const nextSet = currentSetIndex + 1 < orderedSets.length ? orderedSets[currentSetIndex + 1] : null;
  const activeSetIsAcc = isAcceleratedSet(activeSet);
  const activeSetIsUnsoldRound = isUnsoldRoundSet(activeSet);
  const playersInActiveSet = activeSet
    ? activePoolPlayers.filter(
        (p) => normalizeSetCode(p.setCode || p.set) === activeSet.setCode
      )
    : [];
  const remainingInActiveSet = playersInActiveSet.filter(
    (p) => p.status !== 'SOLD' && p.status !== 'UNSOLD'
  ).length;
  const soldInActiveSet = playersInActiveSet.filter((p) => p.status === 'SOLD').length;
  const unsoldInActiveSet = playersInActiveSet.filter((p) => p.status === 'UNSOLD').length;
  const totalUnsoldPlayersCount = (room?.allPlayers || []).filter((p) => p.status === 'UNSOLD').length;
  const auctionPhase =
    room?.phase === 'COMPLETED'
      ? 'AUCTION_COMPLETE'
      : room?.auctionPhase || (room?.activePlayer ? 'IN_SET' : 'PRE_START');

  const handleStartAuction = async () => {
    setIsDrawing(true);
    setStageError(null);
    try {
      const res = await startAuction({ poolMode: room?.poolMode || 'FULL' });
      if (!res.success && res.error) {
        setStageError(res.error);
      }
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : 'Failed to start auction');
    } finally {
      setIsDrawing(false);
    }
  };

  const handleStartNextSet = async () => {
    setIsDrawing(true);
    setStageError(null);
    try {
      const res = await startNextSet();
      if (!res.success && res.error) {
        setStageError(res.error);
      }
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : 'Failed to start next set');
    } finally {
      setIsDrawing(false);
    }
  };

  const handleDrawNext = async () => {
    setIsDrawing(true);
    setStageError(null);
    try {
      const res = await nominateNext({
        mode: 'RANDOM',
      });
      if (!res.success && res.error) {
        setStageError(res.error);
      }
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : 'Failed to nominate next player');
    } finally {
      setIsDrawing(false);
    }
  };

  // Derive role label format
  const getRoleBadge = (roleStr?: string) => {
    switch (roleStr?.toUpperCase()) {
      case 'BAT':
        return 'BATTER';
      case 'WK':
        return 'WICKETKEEPER';
      case 'AR':
        return 'ALL-ROUNDER';
      case 'BOWL':
        return 'BOWLER';
      default:
        return roleStr || 'PLAYER';
    }
  };

  return (
    <div className="h-full w-full relative flex items-center justify-center">
      {activePlayer ? (
        /* HERO ACTIVE PLAYER TV LOWER-THIRD CARD (LEFT COLUMN) */
        <div className="relative w-full h-full bg-white border-2 border-[#DFC98E] shadow-[0_12px_36px_rgba(197,155,56,0.12)] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between overflow-hidden gap-2.5 text-[#0B1437]">
          {/* Dynamic Radial Ambient Spotlight */}
          <div
            className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-72 rounded-full blur-3xl pointer-events-none opacity-12 transition-all duration-700"
            style={{
              backgroundColor: highestTeam ? franchiseTheme.primaryColor : '#D6BE82',
            }}
          />

          {/* Broadcast Stage Header Ribbon: ON THE BLOCK + Set / Accelerated + Orig Sheet Tag */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-[11px] px-3 py-0.5 uppercase tracking-widest shadow-sm">
                {activeSetIsUnsoldRound
                  ? 'UNSOLD ROUND'
                  : activeSetIsAcc
                  ? 'ACCELERATED ROUND'
                  : 'ON THE BLOCK'}
              </span>
              {activeSet && (
                <span className="ipl-slant bg-slate-100 text-[#0B1437] border border-slate-200 font-display font-black text-[11px] px-2.5 py-0.5 uppercase tracking-wider shadow-sm">
                  {activeSetIsUnsoldRound
                    ? 'UNSOLD-ACC'
                    : activeSetIsAcc
                    ? `ACCELERATED • SET ${currentSetIndex + 1}/${orderedSets.length}: ${activeSet.setCode} (${formatSetLabel(activeSet.setCode)})`
                    : `SET ${currentSetIndex + 1}/${orderedSets.length}: ${activeSet.setCode}`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(() => {
                const srNo = activePlayer.origSrNo ?? '—';
                const oSetNo = activePlayer.origSetNo ?? activePlayer.setNo ?? activeSet?.setNo ?? 1;
                const oSetCode = activePlayer.origSetCode || activePlayer.setCode || activeSet?.setCode || '';
                const isAccOrUnsoldPlayer = activeSetIsAcc || activeSetIsUnsoldRound || (activePlayer.setNo ?? 0) >= 13;
                return (
                  <span className="px-2 py-0.5 rounded bg-[#FAF7EF] border border-[#DFC98E] text-[#8A6518] font-mono font-black text-[10px] uppercase tracking-wider tabular-nums shadow-xs">
                    {isAccOrUnsoldPlayer
                      ? `LIST #${srNo} • ORIG SET ${oSetNo} (${oSetCode})`
                      : `PLAYER #${srNo} • SET ${oSetNo} (${oSetCode})`}
                  </span>
                );
              })()}
              <span className="hidden sm:inline text-[10px] font-display font-bold uppercase tracking-widest text-[#8A6518]">
                {activePlayer.cappedStatus || 'AUCTION POOL'}
              </span>
            </div>
          </div>

          {/* OVERLAY: TV BROADCAST STAMP SLAM (SOLD / UNSOLD) */}
          {isJustSold && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B1437]/45 backdrop-blur-sm pointer-events-none">
              <div className="animate-stamp-slam border-8 border-emerald-500 bg-white text-emerald-700 font-display font-black text-3xl sm:text-5xl px-8 sm:px-10 py-4 rounded-3xl tracking-widest uppercase shadow-2xl text-center">
                <span>SOLD • {highestTeam?.name || 'FRANCHISE'}</span>
                <span className="block text-2xl sm:text-3xl font-mono text-[#0B1437] mt-1 tabular-nums">
                  {formatIndianCurrency(room?.currentBid || activePlayer.basePrice)}
                </span>
              </div>
            </div>
          )}

          {isJustUnsold && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B1437]/45 backdrop-blur-sm pointer-events-none">
              <div className="animate-stamp-slam border-8 border-rose-500 bg-white text-rose-600 font-display font-black text-4xl sm:text-6xl px-12 py-4 rounded-3xl tracking-widest uppercase shadow-2xl">
                UNSOLD
              </div>
            </div>
          )}

          {/* Split Stage: Portrait + Broadcast Stack */}
          <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-3 sm:gap-3.5 relative z-10 my-auto min-w-0">
            {/* Left Framed Portrait / Silhouette Stage */}
            <div className="relative shrink-0 flex items-center justify-center">
              <div className="relative w-28 h-32 sm:w-32 sm:h-40 xl:w-36 xl:h-44 rounded-xl bg-white border-2 border-[#DFC98E] p-2 shadow-md flex flex-col items-center justify-center overflow-hidden group">
                <div
                  className="absolute inset-0 rounded-full blur-xl opacity-15 transition-colors duration-500"
                  style={{
                    backgroundColor: highestTeam ? franchiseTheme.primaryColor : '#D6BE82',
                  }}
                />

                {activePlayer.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activePlayer.imageUrl}
                    alt={activePlayer.name}
                    className="w-full h-full object-contain relative z-10 drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <BroadcastCricketSilhouette
                    code={highestTeam?.code || null}
                    size="md"
                    className="relative z-10"
                  />
                )}

                {/* Country / Overseas Badge */}
                <div className="absolute top-1.5 left-1.5 z-20">
                  {activePlayer.isOverseas ? (
                    <div className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-extrabold text-[9px] px-2 py-0.5 tracking-wider flex items-center gap-1 shadow-sm">
                      <Plane className="w-2.5 h-2.5" />
                      <span>OVERSEAS</span>
                    </div>
                  ) : (
                    <div className="ipl-slant bg-emerald-500 text-white font-display font-extrabold text-[9px] px-2 py-0.5 tracking-wider shadow-sm">
                      <span>INDIA</span>
                    </div>
                  )}
                </div>

                {/* Set Tag Bottom Ribbon */}
                <div className="absolute bottom-1 right-2 z-20 text-[9px] font-display font-black uppercase tracking-wider text-[#8A6518] bg-white/95 border border-[#DFC98E] px-1.5 rounded">
                  {activePlayer.setCode || activePlayer.set}
                </div>
              </div>
            </div>

            {/* Right Broadcast Data Stack */}
            <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-2">
              {/* Row 1: Role, Country & Crisp White Base Price Slab */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="ipl-slant ipl-gold-gradient text-[#0B1437] font-display font-black text-[11px] px-2.5 py-0.5 uppercase tracking-wider shadow-sm shrink-0">
                    {getRoleBadge(activePlayer.role)}
                  </span>
                  <span className="ipl-slant bg-slate-100 text-[#0B1437] border border-slate-200 font-display font-extrabold text-[11px] px-2.5 py-0.5 uppercase tracking-wide shadow-sm truncate">
                    {activePlayer.country}
                  </span>
                  {activePlayer.previousTeam && (
                    <span className="text-[11px] text-[#475569] font-display font-bold uppercase whitespace-nowrap">
                      • Prev: <strong className="text-[#0B1437]">{activePlayer.previousTeam}</strong>
                    </span>
                  )}
                </div>

                {/* Base Price Crisp White Angled Slab */}
                <div className="ipl-slant bg-slate-100 border border-slate-200 px-3 py-0.5 shadow-sm shrink-0 flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-display font-bold text-[10px] uppercase tracking-wider text-[#475569]">
                    BASE PRICE
                  </span>
                  <span className="font-display font-black text-sm xl:text-base tabular-nums text-[#0B1437]">
                    {formatIndianCurrency(activePlayer.basePrice)}
                  </span>
                </div>
              </div>

              {/* Row 2: Oversized Barlow Condensed Player Name */}
              <div className="min-w-0">
                <h1
                  className="font-display font-black text-[#0B1437] tracking-tight uppercase leading-[1.0] break-words"
                  style={{ fontSize: 'clamp(1.65rem, 2.5vw, 2.85rem)' }}
                >
                  {activePlayer.name}
                </h1>
                {activePlayer.statsSummary && (
                  <p className="text-[11px] text-[#8A6518] font-display font-bold uppercase tracking-wider mt-1 truncate">
                    {activePlayer.statsSummary}
                  </p>
                )}
              </div>

              {/* Row 3: Dynamic Full-Bleed Franchise Bid Banner */}
              <div className="flex items-stretch min-w-0">
                <div
                  className="ipl-slant w-full min-w-0 px-3.5 py-2.5 shadow-md transition-all duration-300 flex items-center justify-between gap-2.5 border border-[#DFC98E]"
                  style={{
                    background: highestTeam
                      ? franchiseTheme.bannerGradient
                      : 'linear-gradient(90deg, #FFFFFF 0%, #F1F5F9 100%)',
                    color: highestTeam ? franchiseTheme.textColor : '#0B1437',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {highestTeam ? (
                      <FranchiseLogo code={highestTeam.code} size="sm" className="shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-xl bg-white border border-[#DFC98E] flex items-center justify-center shrink-0 shadow-sm">
                        <Flame className="w-4 h-4 text-[#A67C23] animate-bounce" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-display uppercase font-black tracking-widest block opacity-90 truncate">
                        {room?.currentBid && room.currentBid > 0
                          ? 'CURRENT BID'
                          : 'BASE PRICE'}
                      </span>
                      <strong className="font-display font-black text-sm xl:text-base tracking-tight uppercase block leading-tight truncate">
                        {highestTeam ? highestTeam.name : 'OPENING FLOOR BID'}
                      </strong>
                    </div>
                  </div>

                  {/* Oversized Barlow Condensed Bid Price */}
                  <div className="text-right shrink-0 whitespace-nowrap pl-1">
                    <span
                      className="font-display font-black tracking-tight tabular-nums block leading-none"
                      style={{ fontSize: 'clamp(1.4rem, 2.2vw, 2.35rem)' }}
                    >
                      {room?.currentBid && room.currentBid > 0
                        ? formatIndianCurrency(room.currentBid)
                        : formatIndianCurrency(activePlayer.basePrice)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 4: Live Paddle-Raise Bid History Strip */}
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 min-w-0">
                <div className="flex items-center gap-1 shrink-0 text-[10px] font-display font-black text-[#8A6518] uppercase tracking-widest">
                  <Gavel className="w-3 h-3 text-[#A67C23]" />
                  <span>BIDS:</span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
                  {recentBids.length > 0 ? (
                    recentBids.map((bid, idx) => {
                      const teamTheme = getFranchiseTheme(bid.teamCode);
                      const isLatest = idx === 0;

                      return (
                        <div
                          key={bid.id || `${bid.teamCode}-${bid.amount}-${idx}`}
                          className={`ipl-slant flex items-center gap-1.5 px-2.5 py-0.5 shrink-0 transition-all ${
                            isLatest
                              ? 'border-2 border-[#C59B38] shadow-md ring-1 ring-[#DFC98E]/60'
                              : 'border border-slate-200 opacity-90'
                          }`}
                          style={{
                            background: teamTheme.bannerGradient,
                            color: teamTheme.textColor,
                          }}
                        >
                          <FranchiseLogo code={bid.teamCode} size="xs" />
                          <span className="font-display font-black text-[11px] uppercase tracking-wider">
                            {bid.teamCode}
                          </span>
                          <span className="font-display font-extrabold text-[11px] tabular-nums">
                            {formatIndianCurrency(bid.amount)}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-[11px] font-display font-semibold text-[#475569] uppercase tracking-wide truncate">
                      Opening bid at {formatIndianCurrency(activePlayer.basePrice)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Lower-Third Broadcast Ticker */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-[#0B1437] relative z-10 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Radio className="w-3.5 h-3.5 text-[#A67C23] animate-pulse shrink-0" />
              <span className="font-display font-black text-[#8A6518] tracking-wider uppercase shrink-0 text-[11px]">
                TATA IPL 2027 LIVE AUCTION:
              </span>
              <span className="text-[#0B1437] text-xs truncate min-w-0 font-medium">
                {room?.lastActionMessage || 'Live floor bidding active'}
              </span>
            </div>
            <span className="font-display font-bold text-[#8A6518] uppercase text-[10px] shrink-0 whitespace-nowrap">
              {activePlayer.setCode || activePlayer.set} • {getRoleBadge(activePlayer.role)}
            </span>
          </div>
        </div>
      ) : (
        /* IDLE STAGE: TATA IPL 2027 AUCTION CENTERPIECE */
        <div className="w-full h-full bg-white border-2 border-[#DFC98E] shadow-[0_12px_36px_rgba(197,155,56,0.12)] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center text-center relative overflow-hidden text-[#0B1437]">
          {/* Subtle Geometric White-Gold Corner Hairlines */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
            preserveAspectRatio="none"
            viewBox="0 0 600 400"
          >
            <g stroke="#C59B38" strokeOpacity="0.22" strokeWidth="1" fill="none">
              <line x1="0" y1="90" x2="170" y2="0" />
              <line x1="0" y1="150" x2="230" y2="0" />
              <line x1="600" y1="90" x2="430" y2="0" />
              <line x1="600" y1="150" x2="370" y2="0" />
              <line x1="0" y1="310" x2="170" y2="400" />
              <line x1="600" y1="310" x2="430" y2="400" />
            </g>
          </svg>
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-96 h-56 rounded-full bg-[#E8D5A3]/18 blur-3xl pointer-events-none" />

          {/* Top White-Gold Ribbon Label */}
          <div className="ipl-slant relative z-10 mb-3 px-4 py-1 bg-gradient-to-r from-[#FDFBF4] via-white to-[#F5EBD0] border border-[#DFC98E] text-[#8A6518] font-display font-black text-[11px] uppercase tracking-widest shadow-sm">
            {auctionPhase === 'PRE_START' && activeSet
              ? `PLAYER ON DECK • SET ${activeSet.setNo}: ${activeSet.setCode}`
              : auctionPhase === 'MAIN_AUCTION_COMPLETE'
              ? 'MAIN AUCTION SETS COMPLETE • UNSOLD DECISION'
              : auctionPhase === 'UNSOLD_SHORTLIST'
              ? 'UNSOLD ROUND • SHORTLIST SELECTOR'
              : activeSet && activeSetIsUnsoldRound
              ? 'UNSOLD ACCELERATED ROUND • UNSOLD-ACC'
              : activeSet && activeSetIsAcc
              ? `ACCELERATED ROUND • SET ${currentSetIndex + 1}/${orderedSets.length}: ${activeSet.setCode} (${formatSetLabel(activeSet.setCode)})`
              : 'TATA IPL 2027 LIVE AUCTION'}
          </div>

          <h2 className="relative z-10 font-display font-black text-2xl sm:text-3xl text-[#0B1437] tracking-tight uppercase">
            {auctionPhase === 'PRE_START'
              ? 'TATA IPL 2027 AUCTION READY'
              : auctionPhase === 'SET_COMPLETE' && activeSet
              ? `SET ${activeSet.setNo} (${activeSet.setCode}) COMPLETE`
              : auctionPhase === 'MAIN_AUCTION_COMPLETE'
              ? 'MAIN AUCTION SETS COMPLETE'
              : auctionPhase === 'UNSOLD_SHORTLIST'
              ? 'UNSOLD PLAYERS SHORTLISTING'
              : auctionPhase === 'AUCTION_COMPLETE'
              ? 'AUCTION POOL COMPLETE'
              : activeSet && activeSetIsUnsoldRound
              ? 'UNSOLD ACCELERATED ROUND LIVE'
              : activeSet && activeSetIsAcc
              ? `ACCELERATED • SET ${currentSetIndex + 1}/${orderedSets.length}: ${activeSet.setCode}`
              : activeSet
              ? `SET ${activeSet.setNo} (${activeSet.setCode}) LIVE`
              : 'LIVE AUCTION STAGE'}
          </h2>
          <p className="relative z-10 text-xs text-[#475569] max-w-md mt-1 leading-relaxed font-sans">
            {auctionPhase === 'PRE_START' && activeSet
              ? `Set ${activeSet.setNo} (${activeSet.setCode}) • ${playersInActiveSet.length} players ready. Click Start Auction to begin Set ${activeSet.setNo}.`
              : auctionPhase === 'SET_COMPLETE' && activeSet && nextSet
              ? `${soldInActiveSet} sold, ${unsoldInActiveSet} unsold in ${activeSet.setCode}. Up next: ${isAcceleratedSet(nextSet) ? 'ACCELERATED • ' : ''}Set ${nextSet.setNo} (${nextSet.setCode} — ${formatSetLabel(nextSet.setCode)}).`
              : auctionPhase === 'MAIN_AUCTION_COMPLETE'
              ? isAuctioneer
                ? `${totalUnsoldPlayersCount} Unsold Player${totalUnsoldPlayersCount === 1 ? '' : 's'} recorded. Do you want to conduct the Unsold Players Auction Round?`
                : `${totalUnsoldPlayersCount} Unsold Player${totalUnsoldPlayersCount === 1 ? '' : 's'} recorded. Waiting for Auctioneer decision on Unsold Round.`
              : auctionPhase === 'UNSOLD_SHORTLIST'
              ? `Auctioneer is selecting from ${totalUnsoldPlayersCount} Unsold Players for the final Unsold Accelerated Round (UNSOLD-ACC).`
              : auctionPhase === 'AUCTION_COMPLETE'
              ? 'All scheduled sets have concluded. Review final totals or click Conclude & Save Auction to archive results.'
              : activeSet
              ? `${formatSetLabel(activeSet.setCode)} • ${remainingInActiveSet} of ${playersInActiveSet.length} players remaining in this set.`
              : 'Ready for next player nomination onto the auction block.'}
          </p>

          {/* TATA IPL White-Gold Winged Shield & Official Gavel Crest */}
          <div className="relative z-10 my-4 flex items-center justify-center">
            <svg
              aria-hidden="true"
              className="w-40 h-20 text-[#C59B38]/80 pointer-events-none"
              viewBox="0 0 200 100"
              fill="none"
            >
              <path d="M55 34 L12 24 L26 42 L10 46 L34 56 L18 62 L58 64" stroke="url(#goldWing)" strokeWidth="2.5" fill="url(#goldWingFill)" fillOpacity="0.35" strokeLinejoin="round" />
              <path d="M145 34 L188 24 L174 42 L190 46 L166 56 L182 62 L142 64" stroke="url(#goldWing)" strokeWidth="2.5" fill="url(#goldWingFill)" fillOpacity="0.35" strokeLinejoin="round" />
              <path d="M100 8 L138 22 V50 C138 72 119 86 100 94 C81 86 62 72 62 50 V22 Z" fill="#FFFFFF" stroke="url(#goldWing)" strokeWidth="4" />
              <defs>
                <linearGradient id="goldWing" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#E8D5A3" />
                  <stop offset="50%" stopColor="#C59B38" />
                  <stop offset="100%" stopColor="#9E7822" />
                </linearGradient>
                <linearGradient id="goldWingFill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FDFBF4" />
                  <stop offset="100%" stopColor="#E8D5A3" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <Gavel className="w-8 h-8 text-[#9E7822] animate-pulse" />
            </div>
          </div>

          {/* Set / Session Stats Badges (Balanced 2x2 Grid on Mobile, Flex Row on sm+) */}
          <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 mt-1 w-full max-w-md mx-auto text-xs font-display">
            {activeSet && (
              <span className="bg-slate-100 border border-slate-200 text-[#0B1437] font-bold px-2.5 sm:px-3 py-1.5 rounded-lg shadow-sm flex items-center justify-center gap-1.5">
                <span className="text-[#8A6518]">SET:</span>
                <strong className="text-[#0B1437] tabular-nums font-black truncate">
                  {currentSetIndex + 1}/{orderedSets.length} ({activeSet.setCode})
                </strong>
              </span>
            )}
            <span className="bg-slate-100 border border-slate-200 text-emerald-700 font-bold px-2.5 sm:px-3 py-1.5 rounded-lg shadow-sm flex items-center justify-center gap-1.5">
              <span>SOLD:</span>
              <strong className="text-[#0B1437] tabular-nums font-black">{room?.soldHistory?.length || 0}</strong>
            </span>
            <span className="bg-slate-100 border border-slate-200 text-[#475569] font-bold px-2.5 sm:px-3 py-1.5 rounded-lg shadow-sm flex items-center justify-center gap-1.5">
              <span>SET LEFT:</span>
              <strong className="text-[#0B1437] tabular-nums font-black">{remainingInActiveSet}</strong>
            </span>
            <span className="bg-slate-100 border border-slate-200 text-rose-700 font-bold px-2.5 sm:px-3 py-1.5 rounded-lg shadow-sm flex items-center justify-center gap-1.5">
              <span>UNSOLD:</span>
              <strong className="text-[#0B1437] tabular-nums font-black">{room?.unsoldHistory?.length || 0}</strong>
            </span>
          </div>

          {stageError && (
            <div className="mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-medium max-w-md">
              {stageError}
            </div>
          )}

          {/* Auctioneer Three-Stage Controls / Waiting State */}
          <div className="w-full mt-5 max-w-md mx-auto" suppressHydrationWarning>
            {isMounted && isAuctioneer ? (
              <div className="flex flex-col gap-3">
                {auctionPhase === 'PRE_START' ? (
                  <button
                    onClick={handleStartAuction}
                    disabled={isDrawing || !activeSet}
                    className="ipl-slant min-h-[48px] w-full ipl-gold-gradient hover:brightness-105 border border-[#C59B38] disabled:opacity-40 text-[#0B1437] font-display font-black py-3.5 px-6 text-base tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(197,155,56,0.22)] transition transform hover:scale-[1.01] cursor-pointer uppercase"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>
                      {isDrawing
                        ? 'STARTING SET 1...'
                        : activeSet
                        ? `START AUCTION — SET ${activeSet.setNo} (${activeSet.setCode})`
                        : 'START AUCTION'}
                    </span>
                  </button>
                ) : auctionPhase === 'SET_COMPLETE' && nextSet ? (
                  <button
                    onClick={handleStartNextSet}
                    disabled={isDrawing}
                    className="ipl-slant min-h-[48px] w-full bg-gradient-to-r from-emerald-500 via-emerald-500 to-teal-500 hover:brightness-105 disabled:opacity-40 text-white font-display font-black py-3.5 px-6 text-base tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition transform hover:scale-[1.01] cursor-pointer uppercase"
                  >
                    <ArrowRight className="w-5 h-5" />
                    <span>
                      {isDrawing
                        ? `OPENING SET ${nextSet.setNo}...`
                        : isAcceleratedSet(nextSet)
                        ? `START ACCELERATED SET ${nextSet.setNo} (${nextSet.setCode})`
                        : `START NEXT SET → SET ${nextSet.setNo} (${nextSet.setCode})`}
                    </span>
                  </button>
                ) : auctionPhase === 'MAIN_AUCTION_COMPLETE' ? (
                  <div className="flex flex-col gap-2.5">
                    {totalUnsoldPlayersCount > 0 && (
                      <button
                        onClick={() => openUnsoldShortlist()}
                        className="ipl-slant min-h-[48px] w-full ipl-gold-gradient hover:brightness-105 border border-[#C59B38] text-[#0B1437] font-display font-black py-3 px-5 text-sm sm:text-base tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(197,155,56,0.22)] transition cursor-pointer uppercase"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Yes — Shortlist Unsold Players ({totalUnsoldPlayersCount})</span>
                      </button>
                    )}
                    <button
                      onClick={() => onConcludeAuction?.()}
                      disabled={room?.phase === 'COMPLETED'}
                      className="ipl-slant min-h-[46px] w-full bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-display font-black py-3 px-5 text-sm sm:text-base tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20 transition cursor-pointer uppercase"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {totalUnsoldPlayersCount === 0
                          ? 'End Auction & Generate Final Report'
                          : 'No — End Auction & Generate Final Report'}
                      </span>
                    </button>
                  </div>
                ) : auctionPhase === 'UNSOLD_SHORTLIST' ? (
                  <button
                    onClick={() => openUnsoldShortlist()}
                    className="ipl-slant min-h-[48px] w-full ipl-gold-gradient hover:brightness-105 border border-[#C59B38] text-[#0B1437] font-display font-black py-3.5 px-6 text-base tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(197,155,56,0.22)] transition cursor-pointer uppercase"
                  >
                    <Layers className="w-5 h-5" />
                    <span>Open Unsold Players Shortlist Selector</span>
                  </button>
                ) : auctionPhase === 'AUCTION_COMPLETE' ? (
                  <button
                    onClick={() => onConcludeAuction?.()}
                    disabled={room?.phase === 'COMPLETED'}
                    className="ipl-slant min-h-[48px] w-full ipl-gold-gradient hover:brightness-105 border border-[#C59B38] disabled:opacity-40 text-[#0B1437] font-display font-black py-3.5 px-6 text-base tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(197,155,56,0.22)] transition transform hover:scale-[1.01] cursor-pointer uppercase"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>
                      {room?.phase === 'COMPLETED' ? 'Auction Concluded & Saved' : 'Conclude & Save Auction'}
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={handleDrawNext}
                    disabled={isDrawing || room?.phase === 'COMPLETED'}
                    className="ipl-slant min-h-[48px] w-full ipl-gold-gradient hover:brightness-105 border border-[#C59B38] disabled:opacity-40 text-[#0B1437] font-display font-black py-3.5 px-6 text-base tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(197,155,56,0.22)] transition transform hover:scale-[1.01] cursor-pointer uppercase"
                  >
                    <Dice5 className="w-5 h-5" />
                    <span>
                      {isDrawing
                        ? 'DRAWING FROM SET...'
                        : activeSet
                        ? `DRAW NEXT PLAYER (${activeSet.setCode})`
                        : 'DRAW NEXT PLAYER'}
                    </span>
                  </button>
                )}

                {/* Secondary Actions */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 font-display">
                  {onOpenCatalog && (
                    <button
                      onClick={onOpenCatalog}
                      className="min-h-[44px] bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#A67C23]" />
                      <span>Set Catalog ({remainingInActiveSet}/{playersInActiveSet.length})</span>
                    </button>
                  )}

                  {onOpenCustomPlayer && auctionPhase === 'IN_SET' && (
                    <button
                      onClick={onOpenCustomPlayer}
                      className="min-h-[44px] bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Add Custom Player</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-white border border-[#DFC98E] text-xs text-[#8A6518] flex items-center justify-center gap-2.5 text-center shadow-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C59B38] animate-ping shrink-0" />
                <span className="font-display font-bold uppercase tracking-wide text-[#0B1437]">
                  {auctionPhase === 'PRE_START' && activeSet
                    ? `WAITING FOR AUCTIONEER TO START AUCTION (SET ${activeSet.setNo}: ${activeSet.setCode})`
                    : auctionPhase === 'SET_COMPLETE' && activeSet && nextSet
                    ? `SET ${activeSet.setNo} (${activeSet.setCode}) COMPLETE — WAITING FOR AUCTIONEER TO START SET ${nextSet.setNo} (${nextSet.setCode})`
                    : auctionPhase === 'MAIN_AUCTION_COMPLETE'
                    ? 'MAIN SETS COMPLETE — WAITING FOR AUCTIONEER DECISION ON UNSOLD ROUND'
                    : auctionPhase === 'UNSOLD_SHORTLIST'
                    ? 'AUCTIONEER IS SHORTLISTING UNSOLD PLAYERS FOR UNSOLD ROUND...'
                    : auctionPhase === 'AUCTION_COMPLETE'
                    ? 'ALL SETS COMPLETE — WAITING FOR AUCTIONEER TO CONCLUDE & SAVE AUCTION'
                    : activeSet
                    ? `AWAITING AUCTIONEER TO DRAW NEXT PLAYER IN SET ${activeSet.setNo} (${activeSet.setCode})...`
                    : 'AWAITING AUCTIONEER TO NOMINATE NEXT PLAYER...'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

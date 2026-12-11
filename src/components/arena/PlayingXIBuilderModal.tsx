'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plane,
  X,
  AlertTriangle,
  Sparkles,
  Copy,
  CheckCheck,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  Plus,
} from 'lucide-react';
import { FRANCHISES } from '@/data/franchises';
import { BoughtPlayer, FranchiseCode, PlayerRole } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { useAuctionStore } from '@/store/auctionStore';

interface PlayingXIBuilderModalProps {
  franchiseCode: FranchiseCode;
  squad: BoughtPlayer[];
  onClose: () => void;
  roomCode?: string;
  isReadOnly?: boolean;
  userAssignedFranchise?: FranchiseCode | null;
}

type DragPayload =
  | { source: 'XI'; playerId: string; index: number }
  | { source: 'BENCH'; playerId: string };

type SwapSelection =
  | { source: 'XI'; playerId: string; index: number }
  | { source: 'BENCH'; playerId: string }
  | null;

export const PlayingXIBuilderModal: React.FC<PlayingXIBuilderModalProps> = ({
  franchiseCode,
  squad,
  onClose,
  roomCode = 'LIVE',
  isReadOnly = false,
  userAssignedFranchise,
}) => {
  const franchise = FRANCHISES[franchiseCode];
  const normalizedRoomCode = (roomCode || 'LIVE').trim().toUpperCase();
  const storageKey = `ipl_playing_xi_${normalizedRoomCode}_${franchiseCode}`;
  const storeKey = `${normalizedRoomCode}_${franchiseCode}`;

  const playingXIs = useAuctionStore((s) => s.playingXIs);
  const updatePlayingXI = useAuctionStore((s) => s.updatePlayingXI);
  const remoteXI = playingXIs[storeKey];

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [captainId, setCaptainId] = useState<string | null>(null);
  const [wicketKeeperId, setWicketKeeperId] = useState<string | null>(null);
  const [impactPlayerId, setImpactPlayerId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<PlayerRole | 'ALL'>('ALL');
  const [copied, setCopied] = useState(false);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);

  // Drag & Drop + Mobile Swap UI State
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | 'BENCH' | null>(null);
  const [swapSelection, setSwapSelection] = useState<SwapSelection>(null);

  const lastLocalCommitRef = useRef<number>(0);

  const squadIdsSet = useMemo(() => new Set(squad.map((p) => p.id)), [squad]);

  // Initial load from remote store or localStorage, or auto-seed top 11
  useEffect(() => {
    const validIds = (ids: string[]) => ids.filter((id) => squadIdsSet.has(id)).slice(0, 11);

    let localParsed: {
      selectedIds: string[];
      captainId?: string | null;
      wicketKeeperId?: string | null;
      impactPlayerId?: string | null;
      updatedAt?: number;
    } | null = null;

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed.selectedIds)) {
            localParsed = parsed;
          }
        }
      } catch (e) {
        console.warn('Error reading saved Playing XI', e);
      }
    }

    if (remoteXI && (!localParsed || remoteXI.updatedAt >= (localParsed.updatedAt || 0))) {
      const cleaned = validIds(remoteXI.selectedIds || []);
      setSelectedIds(cleaned);
      setCaptainId(remoteXI.captainId && cleaned.includes(remoteXI.captainId) ? remoteXI.captainId : null);
      setWicketKeeperId(
        remoteXI.wicketKeeperId && cleaned.includes(remoteXI.wicketKeeperId) ? remoteXI.wicketKeeperId : null
      );
      setImpactPlayerId(
        remoteXI.impactPlayerId &&
          squadIdsSet.has(remoteXI.impactPlayerId) &&
          !cleaned.includes(remoteXI.impactPlayerId)
          ? remoteXI.impactPlayerId
          : null
      );
      return;
    }

    if (localParsed) {
      const cleaned = validIds(localParsed.selectedIds);
      setSelectedIds(cleaned);
      setCaptainId(localParsed.captainId && cleaned.includes(localParsed.captainId) ? localParsed.captainId : null);
      setWicketKeeperId(
        localParsed.wicketKeeperId && cleaned.includes(localParsed.wicketKeeperId) ? localParsed.wicketKeeperId : null
      );
      setImpactPlayerId(
        localParsed.impactPlayerId &&
          squadIdsSet.has(localParsed.impactPlayerId) &&
          !cleaned.includes(localParsed.impactPlayerId)
          ? localParsed.impactPlayerId
          : null
      );
      return;
    }

    // Default auto-pick first 11 complying with overseas <= 4
    const initial: string[] = [];
    let os = 0;
    for (const p of squad) {
      if (initial.length >= 11) break;
      if (p.isOverseas && os >= 4) continue;
      initial.push(p.id);
      if (p.isOverseas) os++;
    }
    setSelectedIds(initial);
    const wk = squad.find((p) => p.role === 'WK' && initial.includes(p.id));
    setWicketKeeperId(wk ? wk.id : null);
    setCaptainId(initial[0] || null);
    setImpactPlayerId(null);
  }, [storageKey, squad, squadIdsSet]);

  // Apply remote teammate updates cleanly without emitting loops
  useEffect(() => {
    if (!remoteXI) return;
    if (remoteXI.updatedAt <= lastLocalCommitRef.current) return;

    const cleaned = (remoteXI.selectedIds || []).filter((id) => squadIdsSet.has(id)).slice(0, 11);
    setSelectedIds(cleaned);
    setCaptainId(remoteXI.captainId && cleaned.includes(remoteXI.captainId) ? remoteXI.captainId : null);
    setWicketKeeperId(
      remoteXI.wicketKeeperId && cleaned.includes(remoteXI.wicketKeeperId) ? remoteXI.wicketKeeperId : null
    );
    setImpactPlayerId(
      remoteXI.impactPlayerId &&
        squadIdsSet.has(remoteXI.impactPlayerId) &&
        !cleaned.includes(remoteXI.impactPlayerId)
        ? remoteXI.impactPlayerId
        : null
    );

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            selectedIds: cleaned,
            captainId: remoteXI.captainId || null,
            wicketKeeperId: remoteXI.wicketKeeperId || null,
            impactPlayerId: remoteXI.impactPlayerId || null,
            updatedAt: remoteXI.updatedAt,
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }
  }, [remoteXI, squadIdsSet, storageKey]);

  const commitXIUpdate = (
    nextSelectedIds: string[],
    nextCaptainId: string | null = captainId,
    nextKeeperId: string | null = wicketKeeperId,
    nextImpactId: string | null = impactPlayerId
  ) => {
    if (isReadOnly) return;

    const cleanedCaptain = nextCaptainId && nextSelectedIds.includes(nextCaptainId) ? nextCaptainId : null;
    const cleanedKeeper = nextKeeperId && nextSelectedIds.includes(nextKeeperId) ? nextKeeperId : null;
    const cleanedImpact = nextImpactId && !nextSelectedIds.includes(nextImpactId) ? nextImpactId : null;

    const now = Date.now();
    lastLocalCommitRef.current = now;

    setSelectedIds(nextSelectedIds);
    setCaptainId(cleanedCaptain);
    setWicketKeeperId(cleanedKeeper);
    setImpactPlayerId(cleanedImpact);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            selectedIds: nextSelectedIds,
            captainId: cleanedCaptain,
            wicketKeeperId: cleanedKeeper,
            impactPlayerId: cleanedImpact,
            updatedAt: now,
          })
        );
      } catch (e) {
        console.warn('Error saving Playing XI', e);
      }
    }

    updatePlayingXI(franchiseCode, {
      playingXiIds: nextSelectedIds,
      captainId: cleanedCaptain,
      wicketKeeperId: cleanedKeeper,
      impactPlayerId: cleanedImpact,
    });
  };

  // Compute derived player lists & counts
  const squadMap = useMemo(() => new Map(squad.map((p) => [p.id, p])), [squad]);

  const selectedPlayers = useMemo(() => {
    return selectedIds
      .map((id) => squadMap.get(id))
      .filter(Boolean) as BoughtPlayer[];
  }, [selectedIds, squadMap]);

  const benchPlayers = useMemo(() => {
    const xiSet = new Set(selectedIds);
    return squad.filter((p) => !xiSet.has(p.id));
  }, [squad, selectedIds]);

  const filteredBench = useMemo(() => {
    if (roleFilter === 'ALL') return benchPlayers;
    return benchPlayers.filter((p) => p.role === roleFilter);
  }, [benchPlayers, roleFilter]);

  const overseasCount = selectedPlayers.filter((p) => p.isOverseas).length;
  const keeperCount = selectedPlayers.filter((p) => p.role === 'WK').length;
  const impactPlayer = impactPlayerId ? squadMap.get(impactPlayerId) || null : null;

  const requireEditable = (actionMsg?: string) => {
    if (!isReadOnly) return true;
    setWarningMsg(actionMsg || `View Only: Only ${franchise.name} members can edit this Playing XI.`);
    return false;
  };

  const countOverseas = (ids: string[]) =>
    ids.reduce((acc, id) => acc + (squadMap.get(id)?.isOverseas ? 1 : 0), 0);

  const addPlayerToXI = (player: BoughtPlayer, targetIndex?: number) => {
    if (!requireEditable()) return;
    setWarningMsg(null);
    if (selectedIds.includes(player.id)) return;

    if (typeof targetIndex === 'number' && targetIndex < selectedIds.length) {
      // Swap/replace slot at targetIndex
      const next = [...selectedIds];
      const outgoingId = next[targetIndex];
      next[targetIndex] = player.id;

      if (countOverseas(next) > 4) {
        setWarningMsg('Maximum 4 Overseas players allowed in Playing XI under IPL rules.');
        return;
      }

      const nextCap = captainId === outgoingId ? null : captainId;
      const nextWk =
        wicketKeeperId === outgoingId
          ? player.role === 'WK'
            ? player.id
            : null
          : !wicketKeeperId && player.role === 'WK'
          ? player.id
          : wicketKeeperId;
      const nextImpact = impactPlayerId === player.id ? null : impactPlayerId;
      commitXIUpdate(next, nextCap, nextWk, nextImpact);
      return;
    }

    if (selectedIds.length >= 11) {
      setWarningMsg('Playing XI is full (11/11). Swap with a slot or remove a player first.');
      return;
    }

    const next = [...selectedIds, player.id];
    if (countOverseas(next) > 4) {
      setWarningMsg('Maximum 4 Overseas players allowed in Playing XI under IPL rules.');
      return;
    }

    const nextWk = !wicketKeeperId && player.role === 'WK' ? player.id : wicketKeeperId;
    const nextImpact = impactPlayerId === player.id ? null : impactPlayerId;
    commitXIUpdate(next, captainId, nextWk, nextImpact);
  };

  const removeFromXI = (playerId: string) => {
    if (!requireEditable()) return;
    setWarningMsg(null);
    const next = selectedIds.filter((id) => id !== playerId);
    commitXIUpdate(next, captainId, wicketKeeperId, impactPlayerId);
  };

  const moveSlot = (index: number, direction: -1 | 1) => {
    if (!requireEditable()) return;
    const target = index + direction;
    if (target < 0 || target >= selectedIds.length) return;
    setWarningMsg(null);
    const next = [...selectedIds];
    [next[index], next[target]] = [next[target], next[index]];
    commitXIUpdate(next);
  };

  const reorderXI = (fromIndex: number, toIndex: number) => {
    if (!requireEditable()) return;
    if (fromIndex === toIndex || fromIndex < 0 || fromIndex >= selectedIds.length) return;
    setWarningMsg(null);
    const clampedTo = Math.min(toIndex, selectedIds.length - 1);
    const next = [...selectedIds];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(clampedTo, 0, moved);
    commitXIUpdate(next);
  };

  const handleSwapClick = (target: NonNullable<SwapSelection>) => {
    if (!requireEditable()) return;
    setWarningMsg(null);

    if (!swapSelection) {
      setSwapSelection(target);
      return;
    }

    // Tapping same item cancels swap
    if (swapSelection.source === target.source && swapSelection.playerId === target.playerId) {
      setSwapSelection(null);
      return;
    }

    if (swapSelection.source === 'XI' && target.source === 'XI') {
      const next = [...selectedIds];
      [next[swapSelection.index], next[target.index]] = [next[target.index], next[swapSelection.index]];
      commitXIUpdate(next);
      setSwapSelection(null);
      return;
    }

    // XI <-> BENCH swap
    const xiItem = swapSelection.source === 'XI' ? swapSelection : target.source === 'XI' ? target : null;
    const benchItem = swapSelection.source === 'BENCH' ? swapSelection : target.source === 'BENCH' ? target : null;

    if (xiItem && benchItem) {
      const benchPlayer = squadMap.get(benchItem.playerId);
      if (benchPlayer) {
        addPlayerToXI(benchPlayer, xiItem.index);
      }
      setSwapSelection(null);
    }
  };

  const setAsImpactSub = (player: BoughtPlayer) => {
    if (!requireEditable(`View Only: Only ${franchise.name} members can select the Impact Player.`)) return;
    setWarningMsg(null);
    if (impactPlayerId === player.id) {
      commitXIUpdate(selectedIds, captainId, wicketKeeperId, null);
    } else {
      const nextSelected = selectedIds.filter((id) => id !== player.id);
      commitXIUpdate(nextSelected, captainId, wicketKeeperId, player.id);
    }
  };

  // HTML5 Drag Handlers
  const handleDropOnXISlot = (slotIndex: number) => {
    setDragOverSlot(null);
    if (!dragPayload || !requireEditable()) {
      setDragPayload(null);
      return;
    }

    if (dragPayload.source === 'XI') {
      reorderXI(dragPayload.index, slotIndex);
    } else {
      const player = squadMap.get(dragPayload.playerId);
      if (player) {
        addPlayerToXI(player, slotIndex);
      }
    }
    setDragPayload(null);
  };

  const handleDropOnBench = () => {
    setDragOverSlot(null);
    if (!dragPayload || !requireEditable()) {
      setDragPayload(null);
      return;
    }
    if (dragPayload.source === 'XI') {
      removeFromXI(dragPayload.playerId);
    }
    setDragPayload(null);
  };

  const handleCopyLineup = () => {
    const list = selectedPlayers
      .map((p, idx) => {
        const cTag = captainId === p.id ? ' (C)' : '';
        const wkTag = wicketKeeperId === p.id ? ' (WK)' : '';
        const osTag = p.isOverseas ? ' ✈️' : '';
        return `${idx + 1}. ${p.name}${cTag}${wkTag} [${p.role}]${osTag}`;
      })
      .join('\n');

    const subText = impactPlayer ? `\n\nImpact Player Substitute: ${impactPlayer.name} [${impactPlayer.role}]` : '';
    const fullText = `🏏 ${franchise.name} Official Playing XI\n${list}${subText}\n\nOverseas: ${overseasCount}/4 | Squad: ${squad.length} stars`;

    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const roleBadgeClass = (role: PlayerRole) =>
    role === 'BAT'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : role === 'BOWL'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : role === 'AR'
      ? 'bg-purple-50 text-purple-700 border-purple-200'
      : 'bg-white text-[#8A6518] border-[#DFC98E]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[#0B1437]/45 backdrop-blur-md animate-in fade-in">
      <div
        className="bg-white border-2 rounded-2xl w-full max-w-5xl max-h-[94dvh] flex flex-col shadow-2xl overflow-hidden text-[#0B1437]"
        style={{ borderColor: franchise.primaryColor }}
      >
        {/* Modal Header */}
        <div
          className="pt-4 pb-3 px-3 sm:p-5 border-b flex items-center justify-between gap-2 text-white shrink-0"
          style={{
            background: `linear-gradient(135deg, ${franchise.primaryColor}, ${franchise.secondaryColor})`,
            borderColor: `${franchise.primaryColor}55`,
          }}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <FranchiseLogo code={franchise.code} size="md" className="shadow-md shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-black text-base sm:text-lg leading-tight truncate">
                  {franchise.name} Playing XI
                </h3>
                {isReadOnly ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/90 border border-[#DFC98E] text-[#8A6518] whitespace-nowrap">
                    View Only{userAssignedFranchise ? ` • ${userAssignedFranchise}` : ''}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/90 text-emerald-700 whitespace-nowrap">
                    Live Sync • {franchise.code}
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-white/85 truncate">
                {isReadOnly
                  ? `Viewing ${franchise.name}'s matchday batting order.`
                  : 'Drag & drop or use ↑↓ / Swap buttons to set batting order #1–#11.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleCopyLineup}
              className="bg-white/95 hover:bg-white text-[#0B1437] border border-white/40 text-xs font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shadow-sm"
              title="Copy Playing XI sheet to clipboard"
            >
              {copied ? <CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied!' : 'Share Lineup'}</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-black/25 hover:bg-black/45 text-white flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tactical Rule Counters Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[#475569] font-bold uppercase text-[10px]">XI Slots:</span>
              <span
                className={`font-black font-mono px-2 py-0.5 rounded whitespace-nowrap ${
                  selectedIds.length === 11
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                    : 'bg-white text-[#8A6518] border border-[#DFC98E]'
                }`}
              >
                {selectedIds.length} / 11
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#475569] font-bold uppercase text-[10px]">Overseas:</span>
              <span
                className={`font-black font-mono px-2 py-0.5 rounded flex items-center gap-1 whitespace-nowrap ${
                  overseasCount > 4
                    ? 'bg-rose-50 text-rose-700 border border-rose-400 animate-pulse'
                    : overseasCount === 4
                    ? 'bg-white text-[#8A6518] border border-[#DFC98E]'
                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                }`}
              >
                <Plane className="w-3 h-3" />
                <span>{overseasCount} / 4 in XI</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#475569] font-bold uppercase text-[10px]">WK:</span>
              <span
                className={`font-bold font-mono px-2 py-0.5 rounded whitespace-nowrap ${
                  keeperCount >= 1
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-200 text-[#475569]'
                }`}
              >
                {keeperCount >= 1 ? '✓ Ready' : '⚠ Needed'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-[#475569] font-medium whitespace-nowrap">
            Squad: <strong className="text-[#0B1437]">{squad.length}</strong> • Bench:{' '}
            <strong className="text-[#B45309]">{benchPlayers.length}</strong>
          </div>
        </div>

        {/* Overseas / Swap Status Banners */}
        {overseasCount > 4 && (
          <div className="bg-rose-50 border-b border-rose-300 px-4 py-2 text-rose-700 text-xs font-bold flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>IPL Limit Exceeded: {overseasCount}/4 Overseas players in XI. Swap an overseas player to bench.</span>
          </div>
        )}

        {warningMsg && (
          <div className="bg-rose-50 border-b border-rose-300 px-4 py-2 text-rose-700 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{warningMsg}</span>
            </div>
            <button onClick={() => setWarningMsg(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {swapSelection && (
          <div className="bg-[#FAF7EF] border-b border-[#DFC98E] px-4 py-2 text-[#8A6518] text-xs font-bold flex items-center justify-between gap-2 shrink-0">
            <span>
              Swap Mode: Tap any {swapSelection.source === 'XI' ? 'XI slot or Bench player' : 'XI slot (#1–#11)'} to swap with{' '}
              <strong className="text-[#0B1437]">{squadMap.get(swapSelection.playerId)?.name}</strong>
            </span>
            <button
              onClick={() => setSwapSelection(null)}
              className="px-2 py-0.5 rounded bg-white text-[#8A6518] border border-[#DFC98E] text-[11px] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Two-Zone Body: Playing XI Slots (#1-#11) & Squad Bench / Impact Subs */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 bg-[#F4F6FA]">
          {/* ZONE 1: Playing XI (#1-#11) */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <div className="bg-white border border-emerald-300 rounded-xl p-3 sm:p-3.5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-2.5">
                <span className="text-[11px] font-black uppercase text-emerald-700 tracking-wider">
                  Playing XI (Slots #1 – #11)
                </span>
                <span className="text-[10px] text-[#475569] font-mono">
                  {selectedPlayers.length === 11 ? '✅ 11/11 Ready' : `${selectedPlayers.length}/11 Filled`}
                </span>
              </div>

              <div className="space-y-1.5">
                {Array.from({ length: 11 }, (_, slotIndex) => {
                  const player = selectedPlayers[slotIndex] || null;
                  const isDragTarget = dragOverSlot === slotIndex;

                  if (!player) {
                    return (
                      <div
                        key={`empty-slot-${slotIndex}`}
                        onDragOver={(e) => {
                          if (isReadOnly) return;
                          e.preventDefault();
                          setDragOverSlot(slotIndex);
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropOnXISlot(slotIndex);
                        }}
                        onClick={() => {
                          if (!isReadOnly && swapSelection?.source === 'BENCH') {
                            const benchPlayer = squadMap.get(swapSelection.playerId);
                            if (benchPlayer) addPlayerToXI(benchPlayer);
                            setSwapSelection(null);
                          }
                        }}
                        className={`rounded-lg border border-dashed px-2.5 py-2 flex items-center justify-between text-xs transition ${
                          isDragTarget
                            ? 'border-[#C59B38] bg-[#FAF7EF] text-[#8A6518]'
                            : swapSelection?.source === 'BENCH'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700 cursor-pointer'
                            : 'border-slate-300 bg-slate-50 text-[#475569]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-[11px] w-6 text-[#475569]">#{slotIndex + 1}</span>
                          <span className="italic text-[11px]">
                            {isReadOnly ? 'Open slot' : 'Drop player here or + Add from Bench'}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  const isC = captainId === player.id;
                  const isWk = wicketKeeperId === player.id;
                  const isSwapSource =
                    swapSelection?.source === 'XI' && swapSelection.playerId === player.id;

                  return (
                    <div
                      key={player.id}
                      draggable={!isReadOnly}
                      onDragStart={() => {
                        if (isReadOnly) return;
                        setDragPayload({ source: 'XI', playerId: player.id, index: slotIndex });
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setDragOverSlot(null);
                      }}
                      onDragOver={(e) => {
                        if (isReadOnly) return;
                        e.preventDefault();
                        setDragOverSlot(slotIndex);
                      }}
                      onDragLeave={() => setDragOverSlot(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnXISlot(slotIndex);
                      }}
                      onClick={() => {
                        if (swapSelection && !isReadOnly) {
                          handleSwapClick({ source: 'XI', playerId: player.id, index: slotIndex });
                        }
                      }}
                      className={`rounded-lg p-2 flex items-center justify-between gap-1.5 text-xs transition border ${
                        isSwapSource
                          ? 'bg-[#FAF7EF] border-[#C59B38] shadow-sm'
                          : isDragTarget
                          ? 'bg-emerald-50 border-[#C59B38] scale-[1.01]'
                          : swapSelection
                          ? 'bg-white border-[#DFC98E] hover:border-[#C59B38] cursor-pointer'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        {!isReadOnly && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block cursor-grab" />
                        )}
                        <span className="font-mono text-[#8A6518] font-black w-6 text-[11px] shrink-0">
                          #{slotIndex + 1}
                        </span>
                        <span
                          className={`font-black text-[9px] px-1.5 py-0.5 rounded border uppercase shrink-0 ${roleBadgeClass(
                            player.role
                          )}`}
                        >
                          {player.role}
                        </span>
                        <span className="font-bold text-[#0B1437] truncate">{player.name}</span>
                        {player.isOverseas && (
                          <span
                            className="text-[9px] text-blue-600 flex items-center gap-0.5 shrink-0"
                            title="Overseas Player"
                          >
                            <Plane className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            if (!requireEditable()) return;
                            commitXIUpdate(selectedIds, isC ? null : player.id, wicketKeeperId, impactPlayerId);
                          }}
                          className={`min-h-[28px] px-1.5 rounded text-[10px] font-black cursor-pointer transition ${
                            isC
                              ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] shadow-sm'
                              : 'bg-white text-[#475569] hover:text-[#0B1437] border border-slate-300'
                          }`}
                          title="Set as Captain"
                        >
                          C
                        </button>
                        <button
                          onClick={() => {
                            if (!requireEditable()) return;
                            commitXIUpdate(selectedIds, captainId, isWk ? null : player.id, impactPlayerId);
                          }}
                          className={`min-h-[28px] px-1.5 rounded text-[10px] font-black cursor-pointer transition ${
                            isWk
                              ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] shadow-sm'
                              : 'bg-white text-[#475569] hover:text-[#0B1437] border border-slate-300'
                          }`}
                          title="Set as Wicketkeeper"
                        >
                          WK
                        </button>

                        {!isReadOnly && (
                          <>
                            <button
                              onClick={() => moveSlot(slotIndex, -1)}
                              disabled={slotIndex === 0}
                              className="min-h-[28px] w-7 flex items-center justify-center rounded bg-white border border-slate-300 text-[#0B1437] hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => moveSlot(slotIndex, 1)}
                              disabled={slotIndex >= selectedPlayers.length - 1}
                              className="min-h-[28px] w-7 flex items-center justify-center rounded bg-white border border-slate-300 text-[#0B1437] hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() =>
                                handleSwapClick({ source: 'XI', playerId: player.id, index: slotIndex })
                              }
                              className={`min-h-[28px] w-7 flex items-center justify-center rounded border cursor-pointer md:hidden ${
                                isSwapSource
                                  ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38]'
                                  : 'bg-white border-slate-300 text-[#8A6518]'
                              }`}
                              title="Swap slot"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => removeFromXI(player.id)}
                              className="min-h-[28px] w-7 flex items-center justify-center rounded bg-white border border-slate-300 text-[#475569] hover:text-rose-600 transition cursor-pointer"
                              title="Move to Bench"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Impact Player Box */}
              <div className="mt-3 pt-2.5 border-t border-slate-200">
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="font-black text-[#B45309] uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Impact Player Substitute</span>
                  </span>
                  {impactPlayer && !isReadOnly && (
                    <button
                      onClick={() => commitXIUpdate(selectedIds, captainId, wicketKeeperId, null)}
                      className="text-[10px] text-[#475569] hover:text-rose-600 underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {impactPlayer ? (
                  <div className="bg-[#FAF7EF] border border-[#DFC98E] rounded-lg p-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[9px] ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-bold px-1.5 py-0.5 rounded shrink-0">
                        SUB
                      </span>
                      <span className="font-bold text-[#0B1437] truncate">{impactPlayer.name}</span>
                      <span className="text-[10px] text-[#475569] shrink-0">[{impactPlayer.role}]</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-lg p-2 text-center text-[#475569] text-[11px]">
                    Tap &quot;Sub&quot; on any bench player to nominate your Impact Player.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ZONE 2: Squad Bench & Impact Subs */}
          <div
            className={`md:col-span-6 flex flex-col gap-3 rounded-xl border p-3 sm:p-3.5 transition ${
              dragOverSlot === 'BENCH'
                ? 'border-[#C59B38] bg-[#FAF7EF]'
                : 'border-slate-200 bg-white shadow-sm'
            }`}
            onDragOver={(e) => {
              if (isReadOnly || dragPayload?.source !== 'XI') return;
              e.preventDefault();
              setDragOverSlot('BENCH');
            }}
            onDragLeave={() => setDragOverSlot(null)}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnBench();
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-[#0B1437] tracking-wider">
                Squad Bench / Impact Subs ({benchPlayers.length})
              </span>
              <span className="text-[10px] text-[#475569] hidden sm:inline">
                Drag onto XI slot #1–#11
              </span>
            </div>

            {/* Role Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['ALL', 'BAT', 'WK', 'AR', 'BOWL'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    roleFilter === r
                      ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                      : 'bg-slate-100 text-[#475569] hover:text-[#0B1437] border border-slate-200'
                  }`}
                >
                  {r === 'ALL' ? `Bench (${benchPlayers.length})` : r}
                </button>
              ))}
            </div>

            {/* Bench List */}
            <div className="space-y-1.5 overflow-y-auto max-h-[460px] pr-0.5">
              {filteredBench.length === 0 ? (
                <div className="py-10 text-center text-[#475569] text-xs border border-dashed border-slate-300 rounded-xl bg-slate-50">
                  {benchPlayers.length === 0
                    ? 'All squad players are currently in the Playing XI.'
                    : 'No bench players match this role filter.'}
                </div>
              ) : (
                filteredBench.map((player) => {
                  const isSub = impactPlayerId === player.id;
                  const isSwapSource =
                    swapSelection?.source === 'BENCH' && swapSelection.playerId === player.id;

                  return (
                    <div
                      key={player.id}
                      draggable={!isReadOnly}
                      onDragStart={() => {
                        if (isReadOnly) return;
                        setDragPayload({ source: 'BENCH', playerId: player.id });
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setDragOverSlot(null);
                      }}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                        isSwapSource
                          ? 'bg-[#FAF7EF] border-[#C59B38] shadow-sm'
                          : isSub
                          ? 'bg-[#FAF7EF] border-[#DFC98E]'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {!isReadOnly && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block cursor-grab" />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-xs text-[#0B1437] truncate">{player.name}</span>
                            <span
                              className={`text-[9px] font-black px-1.5 py-0.2 rounded uppercase border shrink-0 ${roleBadgeClass(
                                player.role
                              )}`}
                            >
                              {player.role}
                            </span>
                            {player.isOverseas && (
                              <span className="text-[9px] bg-blue-50 text-blue-700 border border-blue-200 px-1 rounded flex items-center gap-0.5 shrink-0">
                                <Plane className="w-2.5 h-2.5" />
                                <span>OS</span>
                              </span>
                            )}
                          </div>

                          <div className="text-[10px] text-[#475569] mt-0.5 flex items-center gap-1.5 truncate">
                            <span className="truncate">{player.country}</span>
                            <span>•</span>
                            <span className="text-emerald-700 font-mono font-bold whitespace-nowrap">
                              {formatIndianCurrency(player.soldAmount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {!isReadOnly && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => setAsImpactSub(player)}
                            className={`min-h-[32px] text-[10px] font-bold px-2 rounded-lg border transition cursor-pointer whitespace-nowrap ${
                              isSub
                                ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38] shadow-sm'
                                : 'bg-white text-[#475569] border-slate-300 hover:text-[#8A6518]'
                            }`}
                            title="Nominate as Impact Player"
                          >
                            {isSub ? '★ Impact' : 'Sub'}
                          </button>

                          {selectedIds.length >= 11 ? (
                            <button
                              onClick={() => handleSwapClick({ source: 'BENCH', playerId: player.id })}
                              className={`min-h-[32px] text-[11px] font-black px-2.5 rounded-lg border transition cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                                isSwapSource
                                  ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38]'
                                  : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500'
                              }`}
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>Swap</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => addPlayerToXI(player)}
                              className="min-h-[32px] text-[11px] font-black px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add XI</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Plane,
  Play,
  PowerOff,
  Search,
  Square,
  Star,
  X,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { Player } from '@/types/auction';
import { formatSetLabel } from '@/lib/setUtils';

interface UnsoldShortlistModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onConcludeAuction: () => void;
}

export const UnsoldShortlistModal: React.FC<UnsoldShortlistModalProps> = ({
  isOpen,
  onClose,
  onConcludeAuction,
}) => {
  const { room, userId, startUnsoldRound } = useAuctionStore();
  const isAuctioneer = !!userId && room?.auctioneerId === userId;

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'BAT' | 'WK' | 'AR' | 'BOWL'>('ALL');
  const [isLaunching, setIsLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unsoldPlayers = useMemo(() => {
    const all = room?.allPlayers || [];
    return all
      .filter((p) => p.status === 'UNSOLD')
      .sort((a, b) => (a.origSrNo ?? 9999) - (b.origSrNo ?? 9999));
  }, [room?.allPlayers]);

  const filteredUnsold = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unsoldPlayers.filter((p) => {
      if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
      if (!q) return true;
      const hay = `${p.origSrNo || ''} ${p.name} ${p.country} ${p.origSetCode || p.setCode || p.set}`.toLowerCase();
      return hay.includes(q);
    });
  }, [unsoldPlayers, searchQuery, roleFilter]);

  if (!isOpen || !room) return null;

  const togglePlayer = (id: string) => {
    if (!isAuctioneer) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setErrorMsg(null);
  };

  const handleSelectAll = () => {
    if (!isAuctioneer) return;
    setSelectedIds(new Set(unsoldPlayers.map((p) => p.id)));
    setErrorMsg(null);
  };

  const handleClearSelection = () => {
    if (!isAuctioneer) return;
    setSelectedIds(new Set());
    setErrorMsg(null);
  };

  const handleStartUnsoldRound = async () => {
    if (!isAuctioneer || selectedIds.size === 0) return;
    setIsLaunching(true);
    setErrorMsg(null);
    try {
      const res = await startUnsoldRound(Array.from(selectedIds));
      if (!res.success && res.error) {
        setErrorMsg(res.error);
      } else {
        onClose?.();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start Unsold Round');
    } finally {
      setIsLaunching(false);
    }
  };

  const selectedCount = Array.from(selectedIds).filter((id) =>
    unsoldPlayers.some((p) => p.id === id)
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1437]/50 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90dvh] bg-white border-2 border-[#DFC98E] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#0B1437]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#F6F8FC] border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-[10px] px-2.5 py-0.5 uppercase tracking-widest">
                UNSOLD ROUND SHORTLIST
              </span>
              <span className="text-[11px] font-bold text-[#8A6518]">
                {unsoldPlayers.length} Unsold Available
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-display font-black text-[#0B1437] uppercase tracking-wide mt-1">
              Select Unsold Players for Accelerated Round
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[#475569] hover:text-[#0B1437] cursor-pointer"
              title="Minimize Selector"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Non-Auctioneer Notice */}
        {!isAuctioneer && (
          <div className="px-4 py-3 bg-[#FAF7EF] border-b border-[#DFC98E] text-xs font-display font-bold text-[#8A6518] uppercase tracking-wider flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#C59B38] animate-ping shrink-0" />
            <span>View Only — Waiting for Auctioneer to pick players for Unsold Round</span>
          </div>
        )}

        {/* Controls Bar */}
        <div className="p-3 bg-white border-b border-slate-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by #SrNo, player name, country, or orig set..."
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38]"
              />
            </div>

            {isAuctioneer && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF7EF] hover:bg-[#F5EBD0] border border-[#C59B38] text-[#8A6518] font-display font-bold text-xs uppercase tracking-wider cursor-pointer transition"
                >
                  Select All Unsold
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[#475569] font-display font-bold text-xs uppercase tracking-wider cursor-pointer transition"
                >
                  Clear Selection
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['ALL', 'BAT', 'WK', 'AR', 'BOWL'] as const).map((rf) => (
                <button
                  key={rf}
                  type="button"
                  onClick={() => setRoleFilter(rf)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-display font-bold uppercase tracking-wider border transition cursor-pointer ${
                    roleFilter === rf
                      ? 'ipl-gold-gradient text-[#0B1437] border-[#C59B38]'
                      : 'bg-slate-100 text-[#475569] border-slate-200 hover:text-[#0B1437]'
                  }`}
                >
                  {rf}
                </button>
              ))}
            </div>
            <span className="text-xs font-display font-bold text-[#8A6518] tabular-nums">
              {selectedCount} Selected of {unsoldPlayers.length} Unsold
            </span>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Unsold Players List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#F4F6FA]">
          {filteredUnsold.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#475569]">
              No unsold players match your filter.
            </div>
          ) : (
            filteredUnsold.map((player: Player, idx) => {
              const isSelected = selectedIds.has(player.id);
              const origSr = player.origSrNo ?? idx + 1;
              const origNo = player.origSetNo ?? player.setNo ?? 1;
              const origCode = player.origSetCode || player.setCode || player.set;
              return (
                <div
                  key={player.id}
                  onClick={() => togglePlayer(player.id)}
                  className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition ${
                    isAuctioneer ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isSelected
                      ? 'bg-[#FAF7EF] border-[#C59B38] shadow-sm'
                      : 'bg-white border-slate-200 hover:border-[#DFC98E]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {isAuctioneer && (
                      <span className="shrink-0 text-[#A67C23]">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 fill-[#FAF7EF] text-[#A67C23]" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-[#0B1437] font-mono font-bold text-[10px] tabular-nums shrink-0">
                      #{origSr}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[#0B1437] truncate flex items-center gap-1.5">
                        <span className="truncate">{player.name}</span>
                        {player.isOverseas && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-sky-50 border border-sky-200 text-sky-700 text-[9px] font-bold uppercase shrink-0">
                            <Plane className="w-2.5 h-2.5" />
                            OS
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#475569] flex items-center gap-1.5 flex-wrap">
                        <span className="text-[#8A6518] font-semibold">{player.role}</span>
                        <span>•</span>
                        <span>{player.country}</span>
                        <span>•</span>
                        <span className="px-1.5 py-0.2 rounded bg-white border border-[#DFC98E] text-[#8A6518] font-mono font-bold text-[10px]">
                          SET {origNo} • {origCode}
                        </span>
                        {origCode && (
                          <span className="hidden sm:inline text-[10px] text-slate-400">
                            ({formatSetLabel(origCode)})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-emerald-700 text-[11px] tabular-nums">
                      ₹{player.basePrice} L
                    </span>
                    {isAuctioneer && (
                      <Star
                        className={`w-4 h-4 ${
                          isSelected ? 'fill-[#C59B38] text-[#C59B38]' : 'text-slate-300'
                        }`}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        {isAuctioneer && (
          <div className="px-4 py-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={onConcludeAuction}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>Cancel &amp; End Auction</span>
            </button>

            <button
              type="button"
              onClick={handleStartUnsoldRound}
              disabled={selectedCount === 0 || isLaunching}
              className="ipl-slant min-h-[44px] ipl-gold-gradient hover:brightness-105 border border-[#C59B38] disabled:opacity-40 text-[#0B1437] font-display font-black text-xs sm:text-sm px-6 py-2.5 uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
            >
              {isLaunching ? (
                <span>Starting Unsold Round...</span>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Unsold Round ({selectedCount} Selected)</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

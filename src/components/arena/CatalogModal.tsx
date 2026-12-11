'use client';

import React, { useState } from 'react';
import { Layers, Search, Dice5, X, Lock } from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { formatIndianCurrency } from '@/lib/utils';
import { getActiveQueuePlayersForRoom, getOrderedSetsForPool, normalizeSetCode } from '@/lib/setUtils';

interface CatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CatalogModal: React.FC<CatalogModalProps> = ({ isOpen, onClose }) => {
  const { room, nominatePlayer, nominateNext } = useAuctionStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSet, setSelectedSet] = useState<string>('ACTIVE');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('UPCOMING');

  if (!isOpen) return null;

  const allPlayers = getActiveQueuePlayersForRoom(room);
  const activePlayer = room?.activePlayer;
  const orderedSets =
    room?.orderedSets && room.orderedSets.length > 0
      ? room.orderedSets
      : getOrderedSetsForPool(allPlayers);
  const currentSetIndex = Math.max(
    0,
    Math.min(room?.currentSetIndex ?? 0, Math.max(0, orderedSets.length - 1))
  );
  const activeSet = orderedSets[currentSetIndex] || null;
  const auctionPhase = room?.auctionPhase || (activePlayer ? 'IN_SET' : 'PRE_START');

  const filteredPlayers = allPlayers.filter((p) => {
    const pCode = normalizeSetCode(p.setCode || p.set);
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.country.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSet =
      selectedSet === 'ALL'
        ? true
        : selectedSet === 'ACTIVE'
        ? !activeSet || pCode === activeSet.setCode
        : pCode === selectedSet;
    const matchesRole = selectedRole === 'ALL' || p.role === selectedRole;
    const matchesStatus = selectedStatus === 'ALL' || p.status === selectedStatus;
    return matchesSearch && matchesSet && matchesRole && matchesStatus;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1437]/45 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-4xl bg-white border-2 border-[#DFC98E] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-[#0B1437]">
        {/* Header */}
        <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between relative">
          <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
          <div>
            <h2 className="text-lg font-black text-[#0B1437] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#A67C23]" />
              Set-by-Set Player Pool Catalog
            </h2>
            <p className="text-xs text-[#475569]">
              {activeSet
                ? `Active Set: Set ${activeSet.setNo} (${activeSet.setCode} — ${activeSet.label}). Strict set order enforced.`
                : 'Strict set order enforced. Players unlock sequentially by set.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#475569] hover:text-[#0B1437] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search player or country..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38]"
            />
          </div>

          <select
            value={selectedSet}
            onChange={(e) => setSelectedSet(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#0B1437]"
          >
            {activeSet && (
              <option value="ACTIVE">
                Active Set: Set {activeSet.setNo} ({activeSet.setCode})
              </option>
            )}
            <option value="ALL">All Sets (Read-Only Future Sets)</option>
            {orderedSets.map((s) => (
              <option key={s.setCode} value={s.setCode}>
                Set {s.setNo}: {s.setCode}
              </option>
            ))}
          </select>

          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#0B1437]"
          >
            <option value="ALL">All Roles</option>
            <option value="BAT">Batters</option>
            <option value="BOWL">Bowlers</option>
            <option value="AR">All-Rounders</option>
            <option value="WK">Wicketkeepers</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-[#0B1437]"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPCOMING">Upcoming Only</option>
            <option value="SOLD">Sold</option>
            <option value="UNSOLD">Unsold</option>
          </select>
        </div>

        {/* Players List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#F4F6FA]">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
            <span className="text-xs text-[#475569]">
              Showing <strong className="text-[#0B1437]">{filteredPlayers.length}</strong> players
            </span>
            <button
              disabled={auctionPhase !== 'IN_SET'}
              onClick={async () => {
                await nominateNext({ mode: 'RANDOM' });
                onClose();
              }}
              className="ipl-gold-gradient border border-[#C59B38] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed text-[#0B1437] font-black text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-sm"
            >
              <Dice5 className="w-3.5 h-3.5" />
              <span>
                {activeSet
                  ? `🎲 Draw Random in Set ${activeSet.setNo} (${activeSet.setCode})`
                  : '🎲 Draw Random in Active Set'}
              </span>
            </button>
          </div>

          {filteredPlayers.length === 0 ? (
            <div className="text-center py-12 text-[#475569]">
              No players matched the current filters
            </div>
          ) : (
            filteredPlayers.map((player) => {
              const isNominated = activePlayer?.id === player.id;
              const playerCode = normalizeSetCode(player.setCode || player.set);
              const isInActiveSet =
                auctionPhase === 'IN_SET' && (!activeSet || playerCode === activeSet.setCode);

              return (
                <div
                  key={player.id}
                  className={`p-3 rounded-xl border flex items-center justify-between transition shadow-sm ${
                    isNominated
                      ? 'bg-[#FAF7EF] border-[#C59B38] text-[#0B1437]'
                      : player.status === 'SOLD'
                      ? 'bg-emerald-50/60 border-emerald-200 text-[#475569]'
                      : player.status === 'UNSOLD'
                      ? 'bg-rose-50/60 border-rose-200 text-[#475569]'
                      : player.status === 'SKIPPED'
                      ? 'bg-[#FAF7EF]/60 border-[#DFC98E] text-[#8A6518]'
                      : 'bg-white border-slate-200 hover:border-[#DFC98E] text-[#0B1437]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-[#8A6518]">
                      {player.role}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#0B1437]">{player.name}</span>
                        {player.isOverseas && (
                          <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.2 rounded font-semibold">
                            Overseas
                          </span>
                        )}
                        <span className="text-[10px] text-[#475569]">({player.country})</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#475569] mt-0.5">
                        <span className="text-[#8A6518] font-semibold font-mono">
                          {formatIndianCurrency(player.basePrice)}
                        </span>
                        <span>•</span>
                        <span>Set: {player.set}</span>
                        {player.status !== 'UPCOMING' && (
                          <>
                            <span>•</span>
                            <span className="uppercase text-[10px] font-bold text-[#475569]">
                              {player.status}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    {isNominated ? (
                      <span className="ipl-gold-gradient border border-[#C59B38] text-[#0B1437] text-xs font-black px-3 py-1.5 rounded-lg shadow animate-pulse">
                        On Stage
                      </span>
                    ) : player.status === 'SOLD' ? (
                      <span className="text-emerald-700 text-xs font-bold">
                        Sold ({player.soldTo})
                      </span>
                    ) : player.status === 'UNSOLD' ? (
                      <span className="text-rose-600 text-xs font-bold">
                        Unsold
                      </span>
                    ) : isInActiveSet ? (
                      <button
                        onClick={async () => {
                          await nominatePlayer(player.id);
                          onClose();
                        }}
                        className="ipl-gold-gradient border border-[#B45309] hover:brightness-105 text-[#0B1437] font-bold text-xs px-3 py-1.5 rounded-lg transition cursor-pointer"
                      >
                        Nominate
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#475569] text-[11px] font-bold bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                        <Lock className="w-3 h-3" />
                        <span>{playerCode}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import { X, Shield, Globe, Award, DollarSign } from 'lucide-react';
import { FRANCHISES } from '@/data/franchises';
import { BoughtPlayer, FranchiseCode, PlayerRole } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { PlayingXIBuilderModal } from './PlayingXIBuilderModal';
import { useAuctionStore } from '@/store/auctionStore';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';

interface SquadDrawerProps {
  franchiseCode: FranchiseCode | null;
  squad: BoughtPlayer[];
  remainingPurse: number;
  initialPurse: number;
  onClose: () => void;
}

const ROLE_LABELS: Record<PlayerRole, string> = {
  BAT: 'Batters',
  WK: 'Wicketkeepers',
  AR: 'All-Rounders',
  BOWL: 'Bowlers',
};

export const SquadDrawer: React.FC<SquadDrawerProps> = ({
  franchiseCode,
  squad,
  remainingPurse,
  initialPurse,
  onClose,
}) => {
  const [showPlayingXI, setShowPlayingXI] = useState(false);
  const { franchiseCode: userFranchise, userId, room } = useAuctionStore();
  const isAuctioneer = !!userId && room?.auctioneerId === userId;
  const canFormXI = !isAuctioneer && userFranchise === franchiseCode;

  if (!franchiseCode) return null;

  const franchise = FRANCHISES[franchiseCode];
  const spentAmount = initialPurse - remainingPurse;
  const overseasCount = squad.filter((p) => p.isOverseas).length;

  // Group squad players by role
  const roles: PlayerRole[] = ['BAT', 'WK', 'AR', 'BOWL'];
  const playersByRole = roles.reduce((acc, role) => {
    acc[role] = squad.filter((p) => p.role === role);
    return acc;
  }, {} as Record<PlayerRole, BoughtPlayer[]>);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1437]/45 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl bg-white border-2 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-[#0B1437]"
        style={{ borderColor: franchise.primaryColor }}
      >
        {/* Header Banner */}
        <div
          className="pt-4 pb-3 px-3 sm:p-5 flex items-center justify-between gap-2 text-white relative overflow-hidden shrink-0"
          style={{
            background: `linear-gradient(135deg, ${franchise.primaryColor}, ${franchise.secondaryColor})`,
          }}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 z-10 min-w-0 flex-1">
            <FranchiseLogo code={franchise.code} size="lg" className="border-white/30 shadow-lg shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-black leading-tight truncate drop-shadow-sm">{franchise.name}</h2>
              <p className="text-[11px] sm:text-xs text-white/85 font-medium truncate">Official Squad & Roster Sheet</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 z-10 shrink-0">
            <button
              onClick={() => setShowPlayingXI(true)}
              className="bg-white/95 hover:bg-white text-[#0B1437] border border-white/40 text-xs font-black px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>{canFormXI ? 'Form Playing XI' : 'View Playing XI'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-black/25 hover:bg-black/45 text-white transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Squad Summary Stats Bar */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 p-2.5 sm:p-4 bg-slate-50 border-b border-slate-200 text-center shrink-0">
          <div className="bg-white px-1.5 py-2 sm:p-2.5 rounded-lg border border-slate-200 min-w-0 shadow-sm">
            <p className="text-[9px] sm:text-[10px] uppercase font-bold text-[#475569] truncate">Total ({Math.max(0, 25 - squad.length)} Left)</p>
            <p className="text-xs sm:text-base font-black text-[#0B1437] whitespace-nowrap tabular-nums">{squad.length} / 25</p>
          </div>
          <div className="bg-white px-1.5 py-2 sm:p-2.5 rounded-lg border border-slate-200 min-w-0 shadow-sm">
            <p className="text-[9px] sm:text-[10px] uppercase font-bold text-[#475569] truncate">OS ({Math.max(0, 8 - overseasCount)} Left)</p>
            <p className="text-xs sm:text-base font-black text-[#B45309] whitespace-nowrap tabular-nums">{overseasCount} / 8</p>
          </div>
          <div className="bg-white px-1.5 py-2 sm:p-2.5 rounded-lg border border-slate-200 min-w-0 shadow-sm">
            <p className="text-[9px] sm:text-[10px] uppercase font-bold text-[#475569] truncate">Spent</p>
            <p className="text-xs sm:text-base font-black text-rose-600 whitespace-nowrap tabular-nums">{formatIndianCurrency(spentAmount)}</p>
          </div>
          <div className="bg-white px-1.5 py-2 sm:p-2.5 rounded-lg border border-slate-200 min-w-0 shadow-sm">
            <p className="text-[9px] sm:text-[10px] uppercase font-bold text-[#475569] truncate">Purse Left</p>
            <p className="text-xs sm:text-base font-black text-emerald-700 whitespace-nowrap tabular-nums">{formatIndianCurrency(remainingPurse)}</p>
          </div>
        </div>

        {/* Squad Breakdown By Role */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 bg-[#F4F6FA]">
          {squad.length === 0 ? (
            <div className="text-center py-12 text-[#475569]">
              <Shield className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p className="font-semibold text-[#0B1437]">No players acquired yet</p>
              <p className="text-xs text-[#475569] mt-1">This franchise has not won any bids so far.</p>
            </div>
          ) : (
            roles.map((role) => {
              const players = playersByRole[role];
              if (players.length === 0) return null;

              return (
                <div key={role} className="space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      {ROLE_LABELS[role]} ({players.length})
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {players.map((p, idx) => (
                      <div
                        key={`${p.id}-${idx}`}
                        className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-2 hover:border-[#DFC98E] transition shadow-sm"
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-[#0B1437] shrink-0">
                            {p.role}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-sm text-[#0B1437] truncate">{p.name}</span>
                              {p.acquisitionTag && (
                                <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[9px] px-1.5 py-0.2 rounded font-bold uppercase shrink-0">
                                  {p.acquisitionTag}
                                </span>
                              )}
                              {p.isOverseas && (
                                <span className="bg-[#FAF7EF] text-[#8A6518] border border-[#DFC98E] text-[9px] px-1 py-0.2 rounded font-semibold flex items-center gap-0.5 shrink-0">
                                  <Globe className="w-2.5 h-2.5" />
                                  OS
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#475569] truncate">{p.country}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-block text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 whitespace-nowrap tabular-nums">
                            {formatIndianCurrency(p.soldAmount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {showPlayingXI && franchiseCode && (
        <PlayingXIBuilderModal
          franchiseCode={franchiseCode}
          squad={squad}
          onClose={() => setShowPlayingXI(false)}
          roomCode={room?.roomCode}
          isReadOnly={!canFormXI}
          userAssignedFranchise={userFranchise}
        />
      )}
    </div>
  );
};

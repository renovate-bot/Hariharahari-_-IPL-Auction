'use client';

import React, { useState, useMemo } from 'react';
import { Shield, Crown, Users, Gavel } from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISES, FRANCHISE_LIST } from '@/data/franchises';
import { FranchiseCode, RoomUser } from '@/types/auction';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { AudioEqualizer } from '@/components/common/AudioEqualizer';
import { formatIndianCurrency } from '@/lib/utils';
import { SquadDrawer } from './SquadDrawer';

interface FranchiseGridPanelProps {
  speakingFranchises: Set<FranchiseCode>;
  activeSpeakerIds: string[];
}

interface HoveredCardInfo {
  code: FranchiseCode;
  rect: DOMRect;
}

export const FranchiseGridPanel: React.FC<FranchiseGridPanelProps> = ({
  speakingFranchises,
  activeSpeakerIds,
}) => {
  const { room } = useAuctionStore();
  const [selectedFranchise, setSelectedFranchise] = useState<FranchiseCode | null>(null);
  const [hoveredCard, setHoveredCard] = useState<HoveredCardInfo | null>(null);

  // Group all participants assigned to each franchise
  const participantsByTeam = useMemo(() => {
    const map: Record<FranchiseCode, RoomUser[]> = {
      CSK: [],
      MI: [],
      RCB: [],
      KKR: [],
      SRH: [],
      RR: [],
      DC: [],
      PBKS: [],
      GT: [],
      LSG: [],
    };
    if (!room?.users) return map;
    Object.values(room.users).forEach((u) => {
      if (u.isOnline && u.franchiseCode && map[u.franchiseCode]) {
        map[u.franchiseCode].push(u);
      }
    });
    return map;
  }, [room?.users]);

  // Quick lookup for active hand-raised rank or battlefield status by franchise
  const handRaiseByTeam = useMemo(() => {
    const map: Partial<Record<FranchiseCode, { label: string; inBattlefield: boolean }>> = {};
    room?.battlefield?.contenders?.forEach((c) => {
      map[c.teamCode] = { label: `⚔️ #${c.sequenceOrder}`, inBattlefield: true };
    });
    room?.handRaiseQueue?.forEach((q, idx) => {
      if (!map[q.teamCode]) {
        map[q.teamCode] = { label: `✋ #${idx + 1}`, inBattlefield: false };
      }
    });
    return map;
  }, [room?.battlefield?.contenders, room?.handRaiseQueue]);

  if (!room) return null;

  const selectedTeamState = selectedFranchise ? room.teams[selectedFranchise] : null;
  const hoveredParticipants = hoveredCard ? participantsByTeam[hoveredCard.code] || [] : [];
  const hoveredFranchise = hoveredCard ? FRANCHISES[hoveredCard.code] : null;

  // Compute safe fixed popover coordinates (placed to the left of the hovered box on desktop, clamped safely)
  let popoverStyle: React.CSSProperties | undefined;
  if (hoveredCard && typeof window !== 'undefined') {
    const popoverWidth = 230;
    const estimatedHeight = Math.min(220, 68 + Math.max(1, hoveredParticipants.length) * 30);
    const placeLeft = hoveredCard.rect.left - popoverWidth - 10;
    const safeLeft =
      placeLeft >= 12
        ? placeLeft
        : Math.min(window.innerWidth - popoverWidth - 12, hoveredCard.rect.right + 10);
    const idealTop = hoveredCard.rect.top + hoveredCard.rect.height / 2 - estimatedHeight / 2;
    const safeTop = Math.max(64, Math.min(window.innerHeight - estimatedHeight - 72, idealTop));

    popoverStyle = {
      position: 'fixed',
      left: `${safeLeft}px`,
      top: `${safeTop}px`,
      width: `${popoverWidth}px`,
      zIndex: 70,
    };
  }

  const maxSquadSize = room.settings?.maxSquadSize || 25;

  return (
    <>
      <div className="h-full ipl-broadcast-panel rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 overflow-hidden">
        {/* Compact Broadcast Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-2 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#A67C23]" />
            <h3 className="font-display font-black text-xs sm:text-sm tracking-wider uppercase text-[#0B1437]">
              10 IPL Franchises
            </h3>
          </div>
          <span className="text-[10px] text-[#475569] font-display font-semibold uppercase tracking-wider hidden sm:inline">
            Hover roster • Tap squad
          </span>
        </div>

        {/* Responsive 10-Team Broadcast Grid: 2 cols mobile (360px+), 5 cols tablet, 2 cols desktop */}
        <div className="flex-1 min-h-0 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-2 gap-2 auto-rows-fr">
          {FRANCHISE_LIST.map((franchise) => {
            const team = room.teams[franchise.code];
            if (!team) return null;

            const isSpeaking = speakingFranchises.has(franchise.code);
            const isHighest = room.highestBidderTeam === franchise.code;
            const handRaise = handRaiseByTeam[franchise.code];
            const memberCount = participantsByTeam[franchise.code]?.length || 0;

            return (
              <button
                key={franchise.code}
                type="button"
                onClick={() => setSelectedFranchise(franchise.code)}
                onMouseEnter={(e) =>
                  setHoveredCard({
                    code: franchise.code,
                    rect: e.currentTarget.getBoundingClientRect(),
                  })
                }
                onMouseMove={(e) => {
                  if (!hoveredCard || hoveredCard.code !== franchise.code) {
                    setHoveredCard({
                      code: franchise.code,
                      rect: e.currentTarget.getBoundingClientRect(),
                    });
                  }
                }}
                onMouseLeave={() => setHoveredCard(null)}
                onFocus={(e) =>
                  setHoveredCard({
                    code: franchise.code,
                    rect: e.currentTarget.getBoundingClientRect(),
                  })
                }
                onBlur={() => setHoveredCard(null)}
                style={{
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: isSpeaking ? '#10B981' : franchise.primaryColor,
                }}
                className={`relative text-left rounded-xl px-2 py-2 sm:px-2.5 transition-all duration-200 flex items-center justify-between gap-1.5 overflow-hidden cursor-pointer group min-w-0 min-h-[58px] shadow-sm ${
                  isSpeaking
                    ? 'bg-emerald-50 ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                    : isHighest
                    ? 'bg-[#FAF7EF] ring-1 ring-[#C59B38] shadow-md'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                {/* Left: Crest + Code + Slots/Members */}
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <div className="relative shrink-0">
                    <FranchiseLogo code={franchise.code} size="sm" />
                    {isSpeaking && (
                      <span
                        className="absolute -top-1 -right-1 flex h-2.5 w-2.5"
                        title="Franchise participant speaking live"
                      >
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)] border border-white" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-display font-black text-xs sm:text-sm text-[#0B1437] group-hover:text-[#8A6518] transition tracking-wide leading-none truncate">
                        {franchise.code}
                      </span>
                      {memberCount > 0 && (
                        <span className="text-[9px] font-mono text-emerald-700 font-bold leading-none">
                          •{memberCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-[#475569] tabular-nums block mt-0.5 leading-none">
                      SLOTS: {team.squad.length}/{maxSquadSize}
                    </span>
                  </div>
                </div>

                {/* Right: Purse + Active Hand Raise Badge */}
                <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                  <span className="text-[9px] font-display font-bold text-[#475569] uppercase tracking-wider leading-none">
                    PURSE LEFT
                  </span>
                  <span className="font-display font-black text-xs sm:text-sm text-[#0B1437] tabular-nums leading-none">
                    {formatIndianCurrency(team.remainingPurse)}
                  </span>
                  {handRaise ? (
                    <span
                      className={`text-[9px] font-display font-black px-1.5 py-0.2 rounded leading-tight uppercase ${
                        handRaise.inBattlefield
                          ? 'bg-emerald-600 text-white'
                          : 'ipl-gold-gradient text-[#0B1437]'
                      }`}
                    >
                      {handRaise.label}
                    </span>
                  ) : isHighest ? (
                    <span className="text-[8px] font-display font-black px-1.5 py-0.2 rounded ipl-gold-gradient border border-[#C59B38] text-[#0B1437] uppercase leading-tight">
                      TOP
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Fixed Hover Popover: Participants Assigned to Hovered Franchise */}
      {hoveredCard && hoveredFranchise && popoverStyle && (
        <div
          style={popoverStyle}
          className="hidden md:block pointer-events-none bg-white border-2 border-[#DFC98E] rounded-xl p-3 shadow-[0_14px_36px_rgba(11,20,55,0.16)] backdrop-blur-xl animate-in fade-in duration-100 text-[#0B1437]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <FranchiseLogo code={hoveredFranchise.code} size="xs" />
              <div className="min-w-0">
                <span className="font-display font-black text-xs text-[#0B1437] uppercase tracking-wider block truncate">
                  {hoveredFranchise.name}
                </span>
                <span className="text-[10px] text-[#475569] font-sans block">
                  Franchise Representatives
                </span>
              </div>
            </div>
            <span className="bg-slate-100 text-[#0B1437] border border-slate-200 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0">
              {hoveredParticipants.length}
            </span>
          </div>

          {hoveredParticipants.length === 0 ? (
            <div className="py-2 text-center text-[11px] text-[#475569] italic flex items-center justify-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>No participants assigned yet</span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-hidden">
              {hoveredParticipants.map((member) => {
                const isMemberSpeaking = activeSpeakerIds.includes(member.id);
                const isMemberAuctioneer = room.auctioneerId === member.id;
                return (
                  <div
                    key={member.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs border ${
                      isMemberSpeaking
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-[#0B1437]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isMemberSpeaking
                            ? 'bg-emerald-500 animate-ping'
                            : member.isOnline
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span className="font-semibold truncate">{member.name}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isMemberAuctioneer && (
                        <span title="Currently Holding Auctioneer Gavel">
                          <Gavel className="w-3 h-3 text-[#A67C23]" />
                        </span>
                      )}
                      {member.teamRole === 'CAPTAIN' && (
                        <span title="Team Captain">
                          <Crown className="w-3 h-3 text-[#A67C23]" />
                        </span>
                      )}
                      {isMemberSpeaking && <AudioEqualizer />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Squad & Playing XI Inspector Modal when a Team Box is Clicked */}
      {selectedFranchise && selectedTeamState && (
        <SquadDrawer
          franchiseCode={selectedFranchise}
          squad={selectedTeamState.squad}
          remainingPurse={selectedTeamState.remainingPurse}
          initialPurse={room.settings.initialPurse}
          onClose={() => setSelectedFranchise(null)}
        />
      )}
    </>
  );
};

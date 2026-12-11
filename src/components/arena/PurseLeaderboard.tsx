'use client';

import React, { useState } from 'react';
import { Shield, Users, Globe, Award, Sparkles } from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISES, FRANCHISE_LIST } from '@/data/franchises';
import { FranchiseCode, TeamState } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { SquadDrawer } from './SquadDrawer';
import { PlayingXIBuilderModal } from './PlayingXIBuilderModal';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { AudioEqualizer } from '@/components/common/AudioEqualizer';

interface PurseLeaderboardProps {
  speakingFranchises?: Set<FranchiseCode>;
}

export const PurseLeaderboard: React.FC<PurseLeaderboardProps> = ({ speakingFranchises }) => {
  const { room, franchiseCode: userFranchise, userId } = useAuctionStore();
  const isAuctioneer = !!userId && room?.auctioneerId === userId;
  const highestBidderTeam = room?.highestBidderTeam;
  const [selectedFranchise, setSelectedFranchise] = useState<FranchiseCode | null>(null);
  const [playingXIFranchise, setPlayingXIFranchise] = useState<FranchiseCode | null>(null);

  if (!room) return null;

  // Sort teams descending by remaining purse
  const sortedTeams = Object.values(room.teams).sort(
    (a, b) => b.remainingPurse - a.remainingPurse
  );

  const selectedTeamState = selectedFranchise ? room.teams[selectedFranchise] : null;

  return (
    <>
      <div className="ipl-broadcast-panel rounded-xl p-4 flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#A67C23]" />
            <h3 className="font-display font-black text-sm tracking-wide uppercase text-[#0B1437]">
              Franchise Purse & Squads
            </h3>
          </div>
          <span className="text-[10px] text-[#475569]">Tap team for squad</span>
        </div>

        {/* Teams List */}
        <div className="space-y-2 overflow-y-auto max-h-[calc(100dvh-200px)] pr-1">
          {sortedTeams.map((team, index) => {
            const franchise = FRANCHISES[team.code];
            const isHighest = highestBidderTeam === team.code;
            const isFranchiseSpeaking = speakingFranchises ? speakingFranchises.has(team.code) : false;

            return (
              <div
                key={team.code}
                onClick={() => setSelectedFranchise(team.code)}
                style={{
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: isFranchiseSpeaking ? '#10B981' : franchise.primaryColor,
                }}
                className={`p-2.5 rounded-xl cursor-pointer transition-all duration-200 relative overflow-hidden group shadow-sm ${
                  isFranchiseSpeaking
                    ? 'bg-emerald-50 ring-2 ring-emerald-400/50 shadow-md'
                    : isHighest
                    ? 'bg-[#FAF7EF] shadow-md'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  {/* Left: Code, Name, Online presence */}
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      <FranchiseLogo code={team.code} size="sm" />
                      {/* Pulsing Green Audio Badge when representative speaks */}
                      {isFranchiseSpeaking && (
                        <span className="absolute -top-1 -right-1 flex h-3 w-3" title="Representative speaking on stage">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)] border border-white" />
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-[#0B1437] group-hover:text-[#8A6518] transition">
                          {franchise.shortName}
                        </span>
                        {isFranchiseSpeaking && (
                          <span className="bg-emerald-100 text-emerald-700 border border-emerald-300 text-[8px] font-black px-1.5 py-0.2 rounded flex items-center gap-1 shadow-sm animate-pulse">
                            <AudioEqualizer />
                            <span>LIVE</span>
                          </span>
                        )}
                        {isHighest && (
                          <span className="ipl-gold-gradient border border-[#C59B38] text-[#0B1437] text-[9px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-tighter flex items-center gap-0.5 animate-pulse">
                            <Sparkles className="w-2.5 h-2.5" />
                            Top Bid
                          </span>
                        )}
                      </div>

                      {/* Squad metrics row */}
                      <div className="flex items-center gap-2 text-[10px] text-[#475569] mt-0.5">
                        <span>
                          Squad: <strong className="text-[#0B1437]">{team.squad.length}/25</strong>
                        </span>
                        <span>•</span>
                        <span>
                          OS: <strong className="text-[#8A6518]">{team.overseasCount}/8</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Remaining Purse, Online Count & Playing XI button */}
                  <div className="text-right flex flex-col items-end">
                    <p className="text-xs font-black text-[#0B1437] tabular-nums">
                      {formatIndianCurrency(team.remainingPurse)}
                    </p>
                    {/* Role-based Playing XI: Only matching franchise member can Form XI; Auctioneer and other teams can only View XI */}
                    {!isAuctioneer && userFranchise === team.code ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlayingXIFranchise(team.code);
                        }}
                        className="bg-white hover:bg-[#FAF7EF] text-[#8A6518] border border-[#DFC98E] text-[9px] font-black px-2 py-0.5 rounded mt-1 transition cursor-pointer flex items-center gap-1 shadow-sm"
                        title="Form and edit Playing XI for your franchise"
                      >
                        <span>Form XI</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlayingXIFranchise(team.code);
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 text-[9px] font-bold px-2 py-0.5 rounded mt-1 transition cursor-pointer flex items-center gap-1"
                        title={isAuctioneer ? `Auctioneer: View ${team.name} Playing XI` : `View ${team.name} Playing XI`}
                      >
                        <span>View XI</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Playing XI Builder Modal */}
      {playingXIFranchise && room.teams[playingXIFranchise] && (
        <PlayingXIBuilderModal
          franchiseCode={playingXIFranchise}
          squad={room.teams[playingXIFranchise].squad}
          onClose={() => setPlayingXIFranchise(null)}
          roomCode={room.roomCode}
          isReadOnly={isAuctioneer || userFranchise !== playingXIFranchise}
          userAssignedFranchise={userFranchise}
        />
      )}

      {/* Squad Drawer Modal */}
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

'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Gavel,
  Shield,
  Users,
  Copy,
  Check,
  Crown,
  Play,
  ArrowRight,
  Eye,
  Settings,
  Sparkles,
  FileSpreadsheet,
  PowerOff,
  Layers,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISE_LIST, FRANCHISES } from '@/data/franchises';
import { AuctionPoolMode, FranchiseCode } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { PlayerPoolUploader, UploadTarget } from '@/components/arena/PlayerPoolUploader';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { AuctionPoolDrawer } from '@/components/AuctionPoolDrawer';
import { PoolLaunchModeModal } from '@/components/PoolLaunchModeModal';

export default function RoomLobbyPage() {
  const params = useParams();
  const router = useRouter();
  const roomCode = (params.code as string)?.toUpperCase();

  const {
    userId,
    userName,
    role,
    franchiseCode,
    room,
    isHost,
    isConnected,
    initSocket,
    claimRole,
    setCaptain,
    enterArena,
    setPbksJansenRefund,
  } = useAuctionStore();

  const [copied, setCopied] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadInitialTarget, setUploadInitialTarget] = useState<UploadTarget>('RETAINED_SQUADS');
  const [isPoolDrawerOpen, setIsPoolDrawerOpen] = useState(false);
  const [isLaunchModeModalOpen, setIsLaunchModeModalOpen] = useState(false);
  const [reopenModeModalAfterPool, setReopenModeModalAfterPool] = useState(false);

  useEffect(() => {
    if (roomCode) {
      initSocket(roomCode);
    }
  }, [roomCode, initSocket]);

  // If room phase has moved beyond LOBBY, navigate to arena
  useEffect(() => {
    if (room && room.phase !== 'LOBBY') {
      router.push(`/room/${roomCode}/arena`);
    }
  }, [room?.phase, roomCode, router]);

  const copyRoomCode = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClaimAuctioneer = async () => {
    setActionError(null);
    const res = await claimRole('AUCTIONEER');
    if (!res.success && res.error) {
      setActionError(res.error);
    }
  };

  const handleClaimSpectator = async () => {
    setActionError(null);
    await claimRole('SPECTATOR');
  };

  const handleJoinFranchise = async (code: FranchiseCode) => {
    setActionError(null);
    const res = await claimRole('TEAM_MEMBER', code);
    if (!res.success && res.error) {
      setActionError(res.error);
    }
  };

  const handleStartAuction = async (selectedPoolMode?: AuctionPoolMode) => {
    setIsStarting(true);
    setActionError(null);
    try {
      const res = await enterArena({ poolMode: selectedPoolMode });
      if (res.success) {
        setIsLaunchModeModalOpen(false);
        router.push(`/room/${roomCode}/arena`);
      } else {
        setActionError(res.error || 'Failed to launch live arena');
      }
    } finally {
      setIsStarting(false);
    }
  };

  const auctioneerUser = room?.auctioneerId ? room.users[room.auctioneerId] : null;
  const isAuctioneerOccupied = !!auctioneerUser && auctioneerUser.isOnline;

  // Solo / Multiplayer Mode: Host or Auctioneer can start anytime
  const canStart = isHost || role === 'AUCTIONEER';

  return (
    <div className="min-h-[100dvh] overflow-x-hidden ipl-stadium-bg text-[#0B1437] flex flex-col selection:bg-[#EAD7A8] selection:text-[#0B1437] font-sans">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xl px-3 sm:px-6 py-3 sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 shadow-sm text-[#0B1437]">
        <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="ipl-slant px-3 py-1 ipl-gold-gradient border border-[#C59B38] text-[#0B1437] flex items-center justify-center font-display font-black text-sm uppercase shadow-sm">
              <Gavel className="w-4 h-4 mr-1.5" />
              <span>TATA IPL 2027</span>
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-display font-black text-[#0B1437] leading-none uppercase tracking-wide">
                AUCTION LOBBY
              </h1>
              <p className="text-[11px] text-[#475569] mt-0.5 font-sans">Franchise & Role Selection</p>
            </div>
          </div>

          {/* Room Code Badge with Copy button */}
          <button
            onClick={copyRoomCode}
            className="min-h-[44px] flex items-center gap-2 bg-white hover:bg-[#FAF7EF] border border-[#DFC98E] px-3 py-1.5 rounded-xl transition text-xs group cursor-pointer shadow-sm"
          >
            <span className="text-[#475569] font-bold uppercase text-[10px]">Room:</span>
            <span className="font-mono font-black text-[#8A6518] tracking-wider text-sm">
              {roomCode}
            </span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#A67C23] group-hover:text-[#0B1437]" />
            )}
          </button>
        </div>

        {/* Start Live Auction Button & Admin Controls */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full py-0.5">
          {/* Auction Pool Drawer Button */}
          <button
            type="button"
            onClick={() => setIsPoolDrawerOpen(true)}
            className="min-h-[44px] shrink-0 bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 px-3.5 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
          >
            <Layers className="w-4 h-4 text-[#A67C23]" />
            <span>
              Pool ({room?.allPlayers?.length || 0})
              {(room?.allPlayers?.filter((p) => !!p.isShortlisted).length || 0) > 0
                ? ` • ★${room?.allPlayers?.filter((p) => !!p.isShortlisted).length}`
                : ''}
            </span>
          </button>

          {/* View All Squads Showcase Navigation */}
          <Link
            href={`/room/${roomCode}/squads`}
            className="min-h-[44px] shrink-0 bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 px-3.5 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 transition shadow-sm uppercase tracking-wider"
          >
            <Users className="w-4 h-4 text-blue-600" />
            <span>Squads</span>
          </Link>

          {(isHost || role === 'AUCTIONEER') && (
            <>
              <button
                onClick={() => {
                  setUploadInitialTarget('RETAINED_SQUADS');
                  setIsUploadModalOpen(true);
                }}
                className="min-h-[44px] shrink-0 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
              >
                <Shield className="w-3.5 h-3.5 text-blue-600" />
                <span>Upload Squad</span>
              </button>

              <button
                onClick={() => {
                  setUploadInitialTarget('AUCTION_POOL');
                  setIsUploadModalOpen(true);
                }}
                className="min-h-[44px] shrink-0 bg-white hover:bg-[#FAF7EF] text-[#8A6518] border border-[#DFC98E] px-3 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#A67C23]" />
                <span>Upload Pool</span>
              </button>

              <button
                onClick={() => setIsLaunchModeModalOpen(true)}
                disabled={!canStart || isStarting}
                className={`ipl-slant min-h-[44px] shrink-0 px-5 py-2 font-display font-black text-xs flex items-center gap-2 uppercase tracking-wider transition shadow-md ${
                  canStart
                    ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] hover:brightness-105 shadow-[0_6px_20px_rgba(197,155,56,0.2)] cursor-pointer animate-pulse'
                    : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isStarting ? 'Launching...' : 'Launch Auction'}</span>
              </button>

              <button
                onClick={() => {
                  if (confirm('Are you sure you want to end this auction session?')) {
                    if (typeof window !== 'undefined') localStorage.removeItem('ipl_active_room_code');
                    router.push('/');
                  }
                }}
                className="min-h-[44px] shrink-0 bg-rose-600 hover:bg-rose-500 text-white border border-rose-500 px-3.5 py-2 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer uppercase tracking-wider"
                title="End Auction session"
              >
                <PowerOff className="w-3.5 h-3.5" />
                <span>End</span>
              </button>
            </>
          )}

          {room && room.phase !== 'LOBBY' && (
            <Link
              href={`/room/${roomCode}/arena`}
              className="min-h-[44px] shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-display font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 uppercase tracking-wider"
            >
              <span>Enter Arena</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-3 sm:p-6 space-y-5">
        {/* Settings & Status Bar */}
        {room && (
          <div className="ipl-broadcast-panel rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <span className="ipl-slant ipl-gold-gradient text-[#0B1437] px-2.5 py-0.5 font-display font-black uppercase tracking-wider text-[11px]">
                AUCTION RULES
              </span>
              <span className="text-[#475569]">
                Purse: <strong className="text-[#B45309]">{formatIndianCurrency(room.settings.initialPurse)}</strong>
              </span>
              <span className="text-[#475569]">
                Squad: <strong className="text-[#0B1437]">{room.settings.minSquadSize} - {room.settings.maxSquadSize}</strong>
              </span>
              <span className="text-[#475569]">
                Max OS: <strong className="text-[#0B1437]">{room.settings.maxOverseas}</strong>
              </span>
              <span className="text-[#475569]">
                Rule: <strong className="text-[#0B1437]">{room.settings.biddingPermission.replace('_', ' ')}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Optional PBKS Marco Jansen ₹7.00 Cr Refund Rule Toggle */}
              {canStart ? (
                <button
                  type="button"
                  onClick={async () => {
                    const nextVal = !room.settings?.pbksJansenRefunded;
                    const res = await setPbksJansenRefund(nextVal);
                    if (!res.success && res.error) setActionError(res.error);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-[11px] font-display font-bold uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5 ${
                    room.settings?.pbksJansenRefunded
                      ? 'ipl-gold-gradient border-[#C59B38] text-[#0B1437] shadow-sm'
                      : 'bg-slate-100 hover:bg-[#FAF7EF] border-slate-300 text-[#0B1437]'
                  }`}
                  title="Optional rule: refund Marco Jansen ₹7.00 Cr into PBKS starting purse"
                >
                  <span>
                    PBKS Jansen ₹7 Cr Refund:{' '}
                    <strong>
                      {room.settings?.pbksJansenRefunded ? 'ON (₹25.30 Cr)' : 'OFF (₹18.30 Cr)'}
                    </strong>
                  </span>
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-display font-bold text-[#475569]">
                  PBKS Purse:{' '}
                  <strong className="text-[#0B1437]">
                    {room.settings?.pbksJansenRefunded ? '₹25.30 Cr (Jansen Refund)' : '₹18.30 Cr'}
                  </strong>
                </span>
              )}

              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[#0B1437] font-display font-bold uppercase tracking-wider">
                  {Object.values(room.users).filter((u) => u.isOnline).length} Online
                </span>
              </div>
            </div>
          </div>
        )}

        {actionError && (
          <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs font-bold text-rose-700 text-center">
            {actionError}
          </div>
        )}

        {/* Top Tier: Special Seats (Auctioneer Podium & Spectator Box) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Auctioneer Seat */}
          <div
            className={`ipl-broadcast-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 transition ${
              role === 'AUCTIONEER'
                ? 'border-[#C59B38] ring-2 ring-[#DFC98E] shadow-lg'
                : 'hover:border-[#DFC98E]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl ipl-gold-gradient border border-[#C59B38] flex items-center justify-center text-[#0B1437] shrink-0 shadow-sm">
                <Gavel className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wider">
                    Auctioneer Podium
                  </h3>
                  <span className="text-[10px] bg-slate-100 text-[#0B1437] border border-slate-200 px-2 py-0.5 rounded font-display font-black uppercase">
                    1 Seat
                  </span>
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  Controls player draws, Battlefield calls, and gavel hammer.
                </p>
                {auctioneerUser && (
                  <p className="text-xs font-bold text-[#8A6518] mt-1 truncate">
                    Occupied by: {auctioneerUser.name} {auctioneerUser.id === userId && '(You)'}
                  </p>
                )}
              </div>
            </div>

            {role === 'AUCTIONEER' ? (
              <span className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-xs px-3.5 py-2 shrink-0 uppercase">
                Your Seat
              </span>
            ) : (
              <button
                onClick={handleClaimAuctioneer}
                disabled={isAuctioneerOccupied}
                className="min-h-[44px] bg-slate-100 hover:bg-[#FAF7EF] disabled:opacity-40 text-[#0B1437] font-display font-bold text-xs px-4 py-2 rounded-xl border border-slate-300 transition shrink-0 cursor-pointer uppercase"
              >
                {isAuctioneerOccupied ? 'Occupied' : 'Claim Podium'}
              </button>
            )}
          </div>

          {/* Spectator Option */}
          <div
            className={`ipl-broadcast-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 transition ${
              role === 'SPECTATOR'
                ? 'border-blue-500 ring-2 ring-blue-400 shadow-lg'
                : 'hover:border-[#DFC98E]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                <Eye className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-black text-sm text-[#0B1437] uppercase tracking-wider">
                  Spectator Lounge
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Watch the live auction broadcast and follow bids in real time.
                </p>
              </div>
            </div>

            {role === 'SPECTATOR' ? (
              <span className="bg-blue-50 text-blue-700 border border-blue-300 font-display font-bold text-xs px-3.5 py-2 rounded-lg shrink-0 uppercase">
                Spectating
              </span>
            ) : (
              <button
                onClick={handleClaimSpectator}
                className="min-h-[44px] bg-slate-100 hover:bg-blue-50 text-[#0B1437] font-display font-bold text-xs px-4 py-2 rounded-xl border border-slate-300 transition shrink-0 cursor-pointer uppercase"
              >
                Spectate
              </button>
            )}
          </div>
        </div>

        {/* 10 IPL Franchise Grid */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-display font-black text-[#0B1437] uppercase tracking-wide flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#A67C23]" />
              10 IPL Franchise Tables
            </h3>
            <span className="text-xs text-[#475569]">
              Join your franchise table for team huddles & floor bidding
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {FRANCHISE_LIST.map((team) => {
              const isMyTeam = franchiseCode === team.code;
              const teamMembers = room
                ? Object.values(room.users).filter(
                    (u) => u.franchiseCode === team.code && u.isOnline
                  )
                : [];
              const captain = teamMembers.find((u) => u.teamRole === 'CAPTAIN');
              const teamState = room?.teams?.[team.code];
              const maxSquad = room?.settings?.maxSquadSize || 25;
              const maxOs = room?.settings?.maxOverseas || 8;
              const squadLen = teamState?.squad?.length ?? 0;
              const osLen = teamState?.overseasCount ?? 0;
              const slotsLeft = Math.max(0, maxSquad - squadLen);
              const osLeft = Math.max(0, maxOs - osLen);

              return (
                <div
                  key={team.code}
                  style={{
                    borderWidth: '2px',
                    borderStyle: 'solid',
                    borderColor: isMyTeam ? '#C59B38' : team.primaryColor,
                  }}
                  className={`bg-white rounded-2xl p-4 flex flex-col justify-between transition-all duration-200 relative overflow-hidden group shadow-sm ${
                    isMyTeam
                      ? 'ring-2 ring-[#DFC98E] shadow-lg'
                      : 'hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <FranchiseLogo code={team.code} size="md" className="shadow-sm" />

                      <span className="text-[10px] font-display font-bold px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#0B1437] uppercase">
                        {teamMembers.length} Online
                      </span>
                    </div>

                    <h4 className="font-display font-black text-sm text-[#0B1437] mb-0.5 group-hover:text-[#8A6518] transition uppercase tracking-wide">
                      {team.name}
                    </h4>
                    <p className="text-[11px] text-[#475569] font-medium mb-2">
                      {team.city}
                    </p>
                    {teamState && (
                      <div className="flex flex-wrap items-center gap-1 mb-2.5 text-[10px] font-mono font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 tabular-nums">
                          {formatIndianCurrency(teamState.remainingPurse)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#0B1437] tabular-nums">
                          {slotsLeft} Slots Left
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#FAF7EF] border border-[#DFC98E] text-[#8A6518] tabular-nums">
                          {osLeft} OS Left
                        </span>
                      </div>
                    )}

                    <div className="space-y-1 mb-4 min-h-[60px]">
                      {teamMembers.length === 0 ? (
                        <p className="text-[11px] text-[#475569] italic">No members online</p>
                      ) : (
                        teamMembers.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between text-xs bg-slate-50 rounded px-2 py-1 border border-slate-200"
                          >
                            <span className="truncate text-[#0B1437] font-medium">
                              {m.name} {m.id === userId && '(You)'}
                            </span>
                            {m.teamRole === 'CAPTAIN' && (
                              <span className="flex items-center gap-0.5 text-[#8A6518] text-[10px] font-bold shrink-0">
                                <Crown className="w-3 h-3" />
                                Capt
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Join / Status Button */}
                  <div>
                    {isMyTeam ? (
                      <div className="min-h-[44px] flex items-center justify-center w-full ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-xs py-2 rounded-xl uppercase">
                        Joined Team Table
                      </div>
                    ) : (
                      <button
                        onClick={() => handleJoinFranchise(team.code)}
                        className="min-h-[44px] w-full bg-slate-100 hover:bg-[#FAF7EF] text-[#0B1437] font-display font-bold text-xs py-2 rounded-xl border border-slate-300 transition cursor-pointer uppercase tracking-wider"
                      >
                        Join {team.code}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Upload Player Pool Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1437]/45 backdrop-blur-sm animate-in fade-in">
          <PlayerPoolUploader
            initialTarget={uploadInitialTarget}
            roomCode={roomCode}
            onClose={() => setIsUploadModalOpen(false)}
          />
        </div>
      )}

      {/* Auction Pool Drawer (View Sets & Star Shortlist Players) */}
      <AuctionPoolDrawer
        isOpen={isPoolDrawerOpen}
        onClose={() => {
          setIsPoolDrawerOpen(false);
          if (reopenModeModalAfterPool) {
            setReopenModeModalAfterPool(false);
            setIsLaunchModeModalOpen(true);
          }
        }}
      />

      {/* Launch Pool Mode Selection Modal (Full List vs Shortlisted Only) */}
      <PoolLaunchModeModal
        isOpen={isLaunchModeModalOpen}
        onClose={() => setIsLaunchModeModalOpen(false)}
        allPlayers={room?.allPlayers || []}
        initialMode={room?.poolMode || 'FULL'}
        confirmLabel="Launch Auction"
        onOpenPoolDrawer={() => {
          setReopenModeModalAfterPool(true);
          setIsPoolDrawerOpen(true);
        }}
        onConfirm={async (mode) => {
          await handleStartAuction(mode);
        }}
      />
    </div>
  );
}

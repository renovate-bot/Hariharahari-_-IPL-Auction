'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Gavel,
  Maximize2,
  ChevronUp,
  ChevronDown,
  Zap,
  Users,
  Radio,
  PowerOff,
  X,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { formatIndianCurrency, getStoredUser, isSuperAdminEmail } from '@/lib/utils';
import { FRANCHISES } from '@/data/franchises';

export const MiniLiveAuctionWidget: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();

  const {
    roomCode: storeRoomCode,
    room,
    franchiseCode,
    placeBid,
    initSocket,
    endAuction,
    leaveAuction,
  } = useAuctionStore();

  const [isMinimized, setIsMinimized] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const isEndingRef = React.useRef(false);

  // Sync and persist active room code
  useEffect(() => {
    if (storeRoomCode) {
      setActiveCode(storeRoomCode);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ipl_active_room_code', storeRoomCode);
      }
    } else if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ipl_active_room_code');
      if (saved) {
        setActiveCode(saved);
        initSocket(saved);
      }
    }
  }, [storeRoomCode, initSocket]);

  const code = storeRoomCode || activeCode;
  const isArena = pathname ? pathname.includes(`/room/${code}/arena`) : false;
  const isAuctionEnded = typeof window !== 'undefined' && code ? localStorage.getItem('ipl_auction_ended') === code : false;

  // Don't render on the main Live Arena page itself or if dismissed/no active room code or completed auction
  if (!code || isArena || isDismissed || room?.phase === 'COMPLETED' || isAuctionEnded) {
    return null;
  }

  const activePlayer = room?.activePlayer;
  const highestTeam = room?.highestBidderTeam ? FRANCHISES[room.highestBidderTeam] : null;

  const handleReturnToStage = () => {
    router.push(`/room/${code}/arena`);
  };

  const handleReturnToLobby = () => {
    router.push(`/room/${code}/lobby`);
  };

  const handleReturnToSquads = () => {
    router.push(`/room/${code}/squads`);
  };

  const currentUser = getStoredUser();
  const isSuperAdmin = currentUser.isAdmin || isSuperAdminEmail(currentUser.userEmail);

  const handleEndAuction = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!confirm('Are you sure you want to conclude this live auction and lock all team squads?')) {
      return;
    }
    if (isEndingRef.current) return;
    isEndingRef.current = true;
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('ipl_active_room_code');
        if (code) localStorage.setItem('ipl_auction_ended', code);
      }
      setIsDismissed(true);
      await endAuction({ confirmed: true });
      await leaveAuction();
    } catch (e) {
      console.warn('Error ending auction:', e);
    }
    router.refresh();
    router.push('/conducted-auctions');
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end select-none animate-in slide-in-from-bottom-5 duration-300">
      {/* Minimized Pill Mode */}
      {isMinimized ? (
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-white/95 hover:bg-[#FAF7EF] border-2 border-[#DFC98E] shadow-xl backdrop-blur-xl px-4 py-2.5 rounded-full flex items-center gap-3 group transition cursor-pointer text-[#0B1437]"
        >
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            <span className="font-mono font-black text-xs text-[#8A6518] uppercase tracking-wider">
              Live Auction: {code}
            </span>
          </div>

          {activePlayer ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <span className="text-xs font-bold text-[#0B1437] max-w-[120px] truncate">
                {activePlayer.name}
              </span>
              <span className="text-xs font-black text-[#8A6518]">
                {room && room.currentBid > 0 ? formatIndianCurrency(room.currentBid) : formatIndianCurrency(activePlayer.basePrice)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[#475569] font-bold border-l border-slate-200 pl-3">
              {room?.phase === 'LOBBY' ? 'Lobby' : room?.phase || 'Active'}
            </span>
          )}

          <ChevronUp className="w-4 h-4 text-[#A67C23] group-hover:-translate-y-0.5 transition" />
        </button>
      ) : (
        /* Compact Floating Corner Card */
        <div className="w-80 md:w-96 bg-white/95 border-2 border-[#DFC98E] rounded-2xl shadow-2xl backdrop-blur-xl p-4 flex flex-col gap-3 text-[#0B1437]">
          {/* Card Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              <span className="font-black text-xs uppercase tracking-wider text-[#0B1437] flex items-center gap-1.5">
                <Gavel className="w-3.5 h-3.5 text-[#A67C23]" />
                <span>Live Auction Active</span>
                <span className="font-mono text-[#8A6518] bg-white px-1.5 py-0.5 rounded border border-[#DFC98E]">
                  {code}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimized(true)}
                title="Minimize to floating pill"
                className="p-1 hover:bg-slate-100 rounded-lg text-[#475569] hover:text-[#0B1437] transition cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsDismissed(true)}
                title="Dismiss widget"
                className="p-1 hover:bg-slate-100 rounded-lg text-[#475569] hover:text-rose-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stage Status & Active Player */}
          {activePlayer ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {activePlayer.imageUrl ? (
                    <img
                      src={activePlayer.imageUrl}
                      alt={activePlayer.name}
                      className="w-10 h-10 rounded-xl object-cover border border-[#DFC98E]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#DFC98E] flex flex-col items-center justify-center font-black text-[10px] text-[#8A6518]">
                      <span>{activePlayer.role}</span>
                      <span className="text-[8px] text-[#475569]">IPL</span>
                    </div>
                  )}

                  <div>
                    <h4 className="font-black text-sm text-[#0B1437] leading-tight">
                      {activePlayer.name}
                    </h4>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] bg-slate-200 text-[#0B1437] px-1.5 py-0.2 rounded font-bold">
                        {activePlayer.role}
                      </span>
                      <span className="text-[10px] text-[#475569]">
                        {activePlayer.country}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-[#475569] uppercase font-bold block">Current Bid</span>
                  <span className="text-sm font-black text-[#B45309] font-mono">
                    {room && room.currentBid > 0 ? formatIndianCurrency(room.currentBid) : formatIndianCurrency(activePlayer.basePrice)}
                  </span>
                </div>
              </div>

              {/* Leading Franchise Pill */}
              <div className="flex items-center justify-between text-xs border-t border-slate-200 pt-2 mt-1">
                <span className="text-[#475569] font-bold">Leader:</span>
                {highestTeam ? (
                  <div className="flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: highestTeam.primaryColor }}
                    />
                    <span className="font-black text-[#0B1437]">{highestTeam.code}</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#475569] italic">Waiting for 1st bid</span>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
              <span className="text-xs font-bold text-[#0B1437] block">
                Session Status: <strong className="text-[#B45309]">{room?.phase || 'READY'}</strong>
              </span>
              <p className="text-[11px] text-[#475569] mt-1">
                {room?.phase === 'LOBBY'
                  ? 'In Lobby — Auctioneer is preparing player pools.'
                  : room?.lastActionMessage || 'Live bidding session in progress.'}
              </p>
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleReturnToStage}
              className="flex-1 ipl-gold-gradient border border-[#B45309] hover:brightness-105 text-[#0B1437] font-black py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Enter Live Stage</span>
            </button>

            <button
              onClick={handleReturnToLobby}
              className="bg-slate-100 hover:bg-slate-200 text-[#0B1437] font-bold py-2 px-2.5 rounded-xl text-xs transition border border-slate-200 cursor-pointer"
            >
              Lobby
            </button>

            <button
              onClick={handleReturnToSquads}
              className="bg-slate-100 hover:bg-slate-200 text-[#0B1437] font-bold py-2 px-2.5 rounded-xl text-xs transition border border-slate-200 cursor-pointer"
            >
              Squads
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={(e) => handleEndAuction(e)}
                className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-black py-2 px-2.5 rounded-xl text-xs transition border border-rose-200 cursor-pointer"
                title="End this live auction session"
              >
                End
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

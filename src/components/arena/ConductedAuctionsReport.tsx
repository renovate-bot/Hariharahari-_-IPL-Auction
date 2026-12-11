'use client';

import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Download,
  Search,
  Shield,
  Plane,
  Gavel,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trophy,
  ExternalLink,
  Users,
  DollarSign,
  TrendingUp,
  Sparkles,
  ArrowLeft,
  Calendar,
  Layers,
  ListOrdered,
  Clock,
  Radio,
} from 'lucide-react';
import { FRANCHISES, FRANCHISE_LIST } from '@/data/franchises';
import { AuctionRoomState, BoughtPlayer, FranchiseCode, Player } from '@/types/auction';
import { formatIndianCurrency, getStoredUser, isSuperAdminEmail } from '@/lib/utils';
import Link from 'next/link';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';

interface ConductedAuctionsReportProps {
  initialRoomCode?: string;
}

interface SessionSummaryItem {
  roomCode: string;
  mode: 'Solo Test' | 'Multiplayer';
  status: 'Completed' | 'In Progress';
  phase: string;
  soldCount: number;
  unsoldCount: number;
  totalAuctioned: number;
  totalSpentLakhs: number;
  totalPlayers: number;
  participatingTeams: string[];
  lastActionMessage: string;
  updatedAt: number;
  createdAt: number;
  formattedDate: string;
}

export const ConductedAuctionsReport: React.FC<ConductedAuctionsReportProps> = ({
  initialRoomCode,
}) => {
  // If an initialRoomCode is passed explicitly, load that room; otherwise default to Master List View
  const [selectedRoomCode, setSelectedRoomCode] = useState<string | null>(
    initialRoomCode ? initialRoomCode.trim().toUpperCase() : null
  );
  const [inputCode, setInputCode] = useState<string>('');
  const [roomState, setRoomState] = useState<AuctionRoomState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionsLoading, setIsSessionsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Drill-down detailed view tabs
  const [activeTab, setActiveTab] = useState<'CHRONO' | 'SOLD' | 'UNSOLD' | 'SQUADS'>('CHRONO');
  const [selectedFranchise, setSelectedFranchise] = useState<FranchiseCode | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sessions, setSessions] = useState<SessionSummaryItem[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'Solo Test' | 'Multiplayer'>('ALL');

  const fetchSessionsList = async () => {
    setIsSessionsLoading(true);
    try {
      const user = getStoredUser();
      const params = new URLSearchParams();
      if (user.userEmail) {
        params.set('email', user.userEmail);
      }
      if (user.isAdmin || isSuperAdminEmail(user.userEmail)) {
        params.set('isAdmin', 'true');
      }
      const qs = params.toString() ? `?${params.toString()}` : '';

      let res = await fetch(`/api/auctions/conducted${qs}`, { cache: 'no-store' });
      if (!res.ok) {
        res = await fetch(`/api/rooms${qs}`, { cache: 'no-store' });
      }
      const data = await res.json();
      let allSessions: SessionSummaryItem[] = data.success && Array.isArray(data.sessions) ? data.sessions : [];

      if (typeof window !== 'undefined') {
        try {
          const map = new Map<string, SessionSummaryItem>();
          allSessions.forEach((s) => map.set(s.roomCode.toUpperCase(), s));

          // 1. Overlay localStorage conducted sessions list
          const localSaved = JSON.parse(localStorage.getItem('ipl_conducted_sessions') || '[]');
          if (Array.isArray(localSaved) && localSaved.length > 0) {
            localSaved.forEach((s) => {
              if (s && s.roomCode) {
                const code = s.roomCode.toUpperCase();
                const existing = map.get(code);
                if (
                  !existing ||
                  (existing.status !== 'Completed' && s.status === 'Completed') ||
                  ((s.soldCount || 0) > (existing.soldCount || 0)) ||
                  ((s.updatedAt || 0) > (existing.updatedAt || 0) && existing.status !== 'Completed')
                ) {
                  map.set(code, s);
                }
              }
            });
          }

          // 2. Active / ended room recovery probe (guarantee recent room is never lost)
          const recentEnded = localStorage.getItem('ipl_auction_ended')?.trim().toUpperCase();
          const recentActive = localStorage.getItem('ipl_active_room_code')?.trim().toUpperCase();
          const probeCodes = Array.from(new Set([recentEnded, recentActive].filter(Boolean) as string[]));

          for (const probeCode of probeCodes) {
            const existing = map.get(probeCode);
            if (!existing || existing.status !== 'Completed' || (existing.soldCount || 0) === 0) {
              try {
                const rRes = await fetch(`/api/room/${probeCode}`, { cache: 'no-store' });
                if (rRes.ok) {
                  const rData = await rRes.json();
                  if (rData.success && rData.room) {
                    const r = rData.room;
                    const isRetainedStar = (p: any) =>
                      p.isRetained === true || p.set === 'Retained' || p.id?.startsWith('ret_');
                    const cleanSold = (r.soldHistory || []).filter((p: any) => !isRetainedStar(p));
                    const cleanUnsold = r.unsoldHistory || [];
                    const totalSpent = cleanSold.reduce(
                      (sum: number, p: any) => sum + (p.soldAmount || 0),
                      0
                    );
                    const isSolo =
                      probeCode.startsWith('SOLO') || r.hostId?.startsWith('solo_');

                    const participatingTeams = Array.from(
                      new Set([
                        ...Object.keys(r.teams || {}),
                        ...cleanSold.map((p: any) => p.soldTo).filter(Boolean),
                      ])
                    );

                    const recoveredItem: SessionSummaryItem = {
                      roomCode: probeCode,
                      mode: isSolo ? 'Solo Test' : 'Multiplayer',
                      status: r.phase === 'COMPLETED' ? 'Completed' : 'In Progress',
                      phase: r.phase || 'COMPLETED',
                      soldCount: cleanSold.length,
                      unsoldCount: cleanUnsold.length,
                      totalAuctioned: cleanSold.length + cleanUnsold.length,
                      totalSpentLakhs: totalSpent,
                      totalPlayers:
                        r.allPlayers?.length || cleanSold.length + cleanUnsold.length,
                      participatingTeams:
                        participatingTeams.length > 0
                          ? participatingTeams
                          : ['CSK', 'MI', 'RCB', 'KKR', 'SRH'],
                      lastActionMessage: r.lastActionMessage || 'Session restored',
                      updatedAt: Date.now(),
                      createdAt: Date.now(),
                      formattedDate: new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: 'numeric',
                        hour12: true,
                      }).format(new Date()),
                    };

                    map.set(probeCode, recoveredItem);
                  }
                }
              } catch {}
            }
          }

          allSessions = Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        } catch {}
      }

      setSessions(allSessions);
    } catch (e) {
      console.warn('Failed to fetch rooms list', e);
    } finally {
      setIsSessionsLoading(false);
    }
  };

  useEffect(() => {
    fetchSessionsList();
  }, []);

  const fetchRoomReport = async (code: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const cleanCode = code.trim().toUpperCase();
      const res = await fetch(`/api/room/${cleanCode}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.room) {
        setRoomState(data.room);
        setSelectedRoomCode(cleanCode);
      } else {
        // Fallback: check localStorage for session details
        if (typeof window !== 'undefined') {
          const localSaved = JSON.parse(localStorage.getItem('ipl_conducted_sessions') || '[]');
          const match = Array.isArray(localSaved)
            ? localSaved.find((s: any) => s.roomCode?.toUpperCase() === cleanCode)
            : null;
          if (match) {
            setRoomState({
              roomCode: match.roomCode,
              phase: 'COMPLETED',
              soldHistory: match.soldPlayers || [],
              unsoldHistory: match.unsoldPlayers || [],
              teams: match.squads || {},
              bidHistory: match.bidHistory || [],
              lastActionMessage: match.lastActionMessage || 'Auction Concluded',
              allPlayers: [],
              users: {},
            } as any);
            setSelectedRoomCode(cleanCode);
            return;
          }
        }
        throw new Error(data.error || `Could not find auction session for room ${code}`);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load auction report');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedRoomCode) {
      fetchRoomReport(selectedRoomCode);
    }
  }, [selectedRoomCode]);

  // Handle manual Room Code submit
  const handleLoadManualCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    fetchRoomReport(inputCode.trim().toUpperCase());
  };

  // Derive Sold Players (Strictly live auction purchases, never retained stars)
  const soldPlayers = useMemo(() => {
    if (!roomState) return [];
    const isCleanBought = (p: { isRetained?: boolean; set?: string; id?: string }) =>
      !p.isRetained && p.set !== 'Retained' && !p.id?.startsWith('ret_');

    if (roomState.soldHistory && roomState.soldHistory.length > 0) {
      return roomState.soldHistory.filter(isCleanBought);
    }
    const bought: BoughtPlayer[] = [];
    Object.values(roomState.teams || {}).forEach((team) => {
      (team.squad || []).forEach((player) => {
        if (isCleanBought(player)) {
          bought.push(player);
        }
      });
    });
    return bought;
  }, [roomState]);

  // Derive Unsold Players
  const unsoldPlayers = useMemo(() => {
    if (!roomState) return [];
    if (roomState.unsoldHistory && roomState.unsoldHistory.length > 0) {
      return roomState.unsoldHistory;
    }
    return (roomState.allPlayers || []).filter((p) => p.status === 'UNSOLD');
  }, [roomState]);

  // Derive Chronological Auction Log (Sold + Unsold ordered)
  const chronologicalLog = useMemo(() => {
    if (!roomState) return [];
    const events: Array<{
      id: string;
      name: string;
      role: string;
      country: string;
      isOverseas: boolean;
      basePrice: number;
      status: 'SOLD' | 'UNSOLD';
      soldTo: FranchiseCode | null;
      soldAmount: number | null;
      order: number;
      timestamp?: number;
    }> = [];

    (roomState.soldHistory || [])
      .filter((p) => !p.isRetained && p.set !== 'Retained' && !p.id?.startsWith('ret_'))
      .forEach((p, index) => {
      events.push({
        id: p.id,
        name: p.name,
        role: p.role,
        country: p.country,
        isOverseas: p.isOverseas,
        basePrice: p.basePrice || 20,
        status: 'SOLD',
        soldTo: p.soldTo,
        soldAmount: p.soldAmount,
        order: index + 1,
      });
    });

    (roomState.unsoldHistory || []).forEach((p, index) => {
      events.push({
        id: p.id,
        name: p.name,
        role: p.role,
        country: p.country,
        isOverseas: p.isOverseas,
        basePrice: p.basePrice || 20,
        status: 'UNSOLD',
        soldTo: null,
        soldAmount: null,
        order: (roomState.soldHistory?.length || 0) + index + 1,
      });
    });

    return events;
  }, [roomState]);

  // Compute Total Auction Spent
  const totalSpentLakhs = useMemo(() => {
    return soldPlayers.reduce((sum, p) => sum + (p.soldAmount || 0), 0);
  }, [soldPlayers]);

  // Filtered Sessions for Master List
  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (modeFilter !== 'ALL' && s.mode !== modeFilter) return false;
      if (inputCode.trim()) {
        const q = inputCode.trim().toUpperCase();
        return (
          s.roomCode.includes(q) ||
          s.participatingTeams.some((t) => t.includes(q))
        );
      }
      return true;
    });
  }, [sessions, modeFilter, inputCode]);

  // Multi-Sheet Excel Export
  const handleExportExcel = () => {
    if (!roomState || !selectedRoomCode) return;

    const wb = XLSX.utils.book_new();

    // Sheet 1: Chronological Auction Log
    const chronoRows = chronologicalLog.map((log) => ({
      Order: log.order,
      PlayerName: log.name,
      Status: log.status,
      Role: log.role,
      Country: log.country,
      IsOverseas: log.isOverseas ? 'Yes' : 'No',
      BasePrice_Cr: ((log.basePrice || 0) / 100).toFixed(2),
      WinningFranchise: log.soldTo || 'UNSOLD',
      SoldPrice_Cr: log.soldAmount ? (log.soldAmount / 100).toFixed(2) : '0.00',
    }));
    const wsChrono = XLSX.utils.json_to_sheet(chronoRows);
    XLSX.utils.book_append_sheet(wb, wsChrono, 'AuctionedLog');

    // Sheet 2: Sold Register
    const soldRows = soldPlayers.map((p) => ({
      PlayerName: p.name,
      WinningFranchise: p.soldTo || 'UNKNOWN',
      Role: p.role,
      Country: p.country,
      IsOverseas: p.isOverseas ? 'Yes' : 'No',
      BasePrice_Cr: ((p.basePrice || 0) / 100).toFixed(2),
      SoldPrice_Cr: ((p.soldAmount || 0) / 100).toFixed(2),
      SoldPrice_Lakhs: p.soldAmount || 0,
    }));
    const wsSold = XLSX.utils.json_to_sheet(soldRows);
    XLSX.utils.book_append_sheet(wb, wsSold, 'SoldRegister');

    // Sheet 3: Unsold Register
    const unsoldRows = unsoldPlayers.map((p) => ({
      PlayerName: p.name,
      Role: p.role,
      Country: p.country,
      IsOverseas: p.isOverseas ? 'Yes' : 'No',
      BasePrice_Cr: ((p.basePrice || 0) / 100).toFixed(2),
      Set: p.set || 'Accelerated',
    }));
    const wsUnsold = XLSX.utils.json_to_sheet(unsoldRows);
    XLSX.utils.book_append_sheet(wb, wsUnsold, 'UnsoldRegister');

    // Sheet 4: Final Franchise Squads
    const allSquadRows: Array<Record<string, unknown>> = [];
    FRANCHISE_LIST.forEach((f) => {
      const team = roomState.teams?.[f.code];
      const retained = (team?.squad || []).filter((p) => p.isRetained);
      const squadBought = (team?.squad || []).filter((p) => !p.isRetained);
      const historyBought = soldPlayers.filter((p) => p.soldTo === f.code);
      const boughtMap = new Map<string, BoughtPlayer>();
      squadBought.forEach((p) => boughtMap.set(p.name.toLowerCase(), p));
      historyBought.forEach((p) => {
        if (!boughtMap.has(p.name.toLowerCase())) {
          boughtMap.set(p.name.toLowerCase(), p);
        }
      });
      const fullSquad = [...retained, ...Array.from(boughtMap.values())];

      fullSquad.forEach((p) => {
        allSquadRows.push({
          Franchise: f.code,
          FranchiseName: f.name,
          PlayerName: p.name,
          Role: p.role,
          Country: p.country,
          IsOverseas: p.isOverseas ? 'Yes' : 'No',
          AcquisitionType: p.isRetained ? 'Pre-Retained' : 'Auction Bought',
          Price_Cr: ((p.soldAmount || p.basePrice || 0) / 100).toFixed(2),
        });
      });
    });
    const wsSquads = XLSX.utils.json_to_sheet(allSquadRows);
    XLSX.utils.book_append_sheet(wb, wsSquads, 'UpdatedSquads');

    XLSX.writeFile(wb, `IPL_2027_Auction_Report_${selectedRoomCode}.xlsx`);
  };

  // CSV Export for Quick Viewing
  const handleExportCSV = () => {
    if (!roomState || !selectedRoomCode) return;

    let csv = 'Franchise,PlayerName,Role,Country,IsOverseas,Type,Price_Cr\n';
    FRANCHISE_LIST.forEach((f) => {
      const team = roomState.teams?.[f.code];
      const retained = (team?.squad || []).filter((p) => p.isRetained);
      const squadBought = (team?.squad || []).filter((p) => !p.isRetained);
      const historyBought = soldPlayers.filter((p) => p.soldTo === f.code);
      const boughtMap = new Map<string, BoughtPlayer>();
      squadBought.forEach((p) => boughtMap.set(p.name.toLowerCase(), p));
      historyBought.forEach((p) => {
        if (!boughtMap.has(p.name.toLowerCase())) {
          boughtMap.set(p.name.toLowerCase(), p);
        }
      });
      const fullSquad = [...retained, ...Array.from(boughtMap.values())];

      fullSquad.forEach((p) => {
        const priceCr = ((p.soldAmount || p.basePrice || 0) / 100).toFixed(2);
        csv += `"${f.code}","${p.name}","${p.role}","${p.country}","${p.isOverseas ? 'Yes' : 'No'}","${
          p.isRetained ? 'Retained' : 'Bought'
        }","${priceCr}"\n`;
      });
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `IPL_2027_Squads_${selectedRoomCode}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // -------------------------------------------------------------
  // 1. MASTER LIST VIEW (DEFAULT ENTRY STATE)
  // -------------------------------------------------------------
  if (!selectedRoomCode) {
    return (
      <div className="space-y-6 animate-in fade-in text-[#0B1437]">
        {/* Top Header & Search Bar */}
        <div className="bg-white border-2 border-[#DFC98E] rounded-2xl p-6 shadow-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#8A6518] bg-[#FAF7EF] px-2.5 py-0.5 rounded border border-[#DFC98E] flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-[#A67C23]" />
                  Historical Archive
                </span>
                <span className="text-xs text-[#475569] font-mono">
                  {sessions.length} Recorded Sessions
                </span>
              </div>
              <h2 className="text-2xl font-black text-[#0B1437] tracking-tight">
                Conducted Auctions Directory
              </h2>
              <p className="text-xs text-[#475569] mt-1">
                Inspect complete chronological hammer logs, sold & unsold player registers, and final franchise rosters for any solo test or multiplayer room.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={fetchSessionsList}
                disabled={isSessionsLoading}
                className="bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSessionsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Search Bar & Mode Filter Bar */}
          <div className="pt-4 flex flex-col sm:flex-row items-center gap-3">
            <form onSubmit={handleLoadManualCode} className="flex-1 w-full flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  placeholder="Enter or search Room Code (e.g. GLZ8PJ, SOLO-923)..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-4 py-2.5 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38] transition font-mono uppercase"
                />
              </div>
              <button
                type="submit"
                className="ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-black text-xs px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0 shadow-sm"
              >
                Load Session Report
              </button>
            </form>

            {/* Mode Filter Pills */}
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 p-1 rounded-xl shrink-0">
              {(['ALL', 'Multiplayer', 'Solo Test'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setModeFilter(mode)}
                  className={`text-[11px] font-bold px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    modeFilter === mode
                      ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] shadow-sm'
                      : 'text-[#475569] hover:text-[#0B1437]'
                  }`}
                >
                  {mode === 'ALL' ? 'All Modes' : mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Master Sessions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isSessionsLoading ? (
            <div className="col-span-full py-16 text-center text-[#475569] bg-white rounded-2xl border border-slate-200">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#A67C23]" />
              <p className="font-bold text-sm text-[#0B1437]">Loading conducted auction sessions...</p>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="col-span-full py-16 text-center text-[#475569] bg-white rounded-2xl border border-slate-200 space-y-3">
              <Trophy className="w-10 h-10 mx-auto opacity-30 text-[#A67C23]" />
              <p className="font-bold text-sm text-[#0B1437]">No matching auction sessions found</p>
              <p className="text-xs text-[#475569] max-w-sm mx-auto">
                Conduct an auction in Solo Test or create a Multiplayer room to see it archived here.
              </p>
              <div className="pt-2">
                <button
                  onClick={fetchSessionsList}
                  disabled={isSessionsLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-black text-xs transition shadow-sm cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSessionsLoading ? 'animate-spin' : ''}`} />
                  <span>Scan & Refresh Sessions</span>
                </button>
              </div>
            </div>
          ) : (
            filteredSessions.map((s) => (
              <div
                key={s.roomCode}
                onClick={() => fetchRoomReport(s.roomCode)}
                className="bg-white border border-slate-200 hover:border-[#C59B38] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between gap-4"
              >
                <div>
                  {/* Top Bar: Room Code, Mode, Status */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C59B38] group-hover:animate-ping" />
                      <span className="font-mono text-lg font-black text-[#8A6518] tracking-wider">
                        {s.roomCode}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase border ${
                        s.mode === 'Solo Test'
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}>
                        {s.mode}
                      </span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase border ${
                        s.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-[#FAF7EF] text-[#8A6518] border-[#DFC98E]'
                      }`}>
                        {s.status}
                      </span>
                    </div>
                  </div>

                  {/* Date & Time */}
                  <div className="flex items-center gap-1.5 text-xs text-[#475569] mb-3">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{s.formattedDate}</span>
                  </div>

                  {/* KPI Metrics */}
                  <div className="grid grid-cols-3 gap-2 py-2 bg-slate-50 rounded-xl p-2.5 border border-slate-200 text-center">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Sold</span>
                      <span className="text-sm font-black text-emerald-700 font-mono">{s.soldCount}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Unsold</span>
                      <span className="text-sm font-black text-rose-600 font-mono">{s.unsoldCount}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#475569] block">Total Spent</span>
                      <span className="text-sm font-black text-[#0B1437] font-mono">
                        ₹{(s.totalSpentLakhs / 100).toFixed(1)} Cr
                      </span>
                    </div>
                  </div>

                  {/* Participating Teams Badges */}
                  <div className="mt-3">
                    <span className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1.5">
                      Participating Franchises ({s.participatingTeams.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {s.participatingTeams.slice(0, 8).map((code) => (
                        <FranchiseLogo key={code} code={code} size="xs" />
                      ))}
                      {s.participatingTeams.length > 8 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-[#475569] border border-slate-200">
                          +{s.participatingTeams.length - 8}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer action */}
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-[#475569] truncate max-w-[200px]">
                    {s.lastActionMessage}
                  </span>
                  <span className="text-[#8A6518] font-black flex items-center gap-1 group-hover:translate-x-0.5 transition shrink-0">
                    <span>Inspect Drill-Down</span>
                    <span>→</span>
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // 2. DETAILED AUCTION HISTORY VIEW (DRILL-DOWN ON CLICK)
  // -------------------------------------------------------------
  return (
    <div className="space-y-6 animate-in fade-in text-[#0B1437]">
      {/* Top Navigation & Action Banner */}
      <div className="bg-white border-2 border-[#DFC98E] rounded-2xl p-5 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => {
              setSelectedRoomCode(null);
              setRoomState(null);
            }}
            className="text-xs font-bold text-[#8A6518] hover:text-[#6B4D10] flex items-center gap-1.5 mb-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>← Back to Sessions Directory</span>
          </button>

          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Conducted Auction Report
            </span>
            <span className="text-xs text-[#475569] font-mono font-bold">
              Room: {selectedRoomCode}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#0B1437] tracking-tight flex items-center gap-2">
            <span>Official Auction Outcomes & Historical Register</span>
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Full audit log of hammer events, winning prices, passed stars, and team-wise rosters.
          </p>
        </div>

        {/* Action Controls: Export & Live Stage */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportExcel}
            disabled={!roomState}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Download multi-sheet Excel spreadsheet with squads, sold, and unsold players"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Download Excel (.xlsx)</span>
          </button>

          <button
            onClick={handleExportCSV}
            disabled={!roomState}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Download Final Squads CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          <Link
            href={`/room/${selectedRoomCode}/arena`}
            className="ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1 shadow-sm transition cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Live Stage</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold text-center">
          {errorMsg}
        </div>
      )}

      {/* Summary KPI Cards */}
      {roomState && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-[#475569] uppercase block">Auction Bought Stars</span>
            <span className="text-xl font-black text-emerald-700 font-mono mt-0.5 block">
              {soldPlayers.length} Players
            </span>
            <span className="text-[10px] text-[#475569]">Acquired across 10 tables</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-[#475569] uppercase block">Total Spent in Auction</span>
            <span className="text-xl font-black text-[#0B1437] font-mono mt-0.5 block">
              ₹{(totalSpentLakhs / 100).toFixed(2)} Cr
            </span>
            <span className="text-[10px] text-[#475569]">Live auction expenditure</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-[#475569] uppercase block">Passed Unsold</span>
            <span className="text-xl font-black text-rose-600 font-mono mt-0.5 block">
              {unsoldPlayers.length} Stars
            </span>
            <span className="text-[10px] text-[#475569]">Eligible for accelerated round</span>
          </div>

          <div className="bg-white border border-[#DFC98E] rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-[#475569] uppercase block">Top Auction Pick</span>
            {soldPlayers.length > 0 ? (
              (() => {
                const top = [...soldPlayers].sort((a, b) => (b.soldAmount || 0) - (a.soldAmount || 0))[0];
                return (
                  <div>
                    <span className="text-sm font-black text-[#8A6518] truncate block mt-0.5">
                      {top.name} ({top.soldTo})
                    </span>
                    <span className="text-[11px] font-mono text-emerald-700 font-bold">
                      ₹{((top.soldAmount || 0) / 100).toFixed(2)} Cr
                    </span>
                  </div>
                );
              })()
            ) : (
              <span className="text-xs text-[#475569] mt-1 block">None yet</span>
            )}
          </div>
        </div>
      )}

      {/* Main Tab Controls (4 Drill-Down Views) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActiveTab('CHRONO')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'CHRONO'
                ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] shadow-sm'
                : 'bg-white hover:bg-slate-100 text-[#0B1437] border border-slate-200'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Complete Auctioned Log ({chronologicalLog.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('SOLD')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'SOLD'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-[#0B1437] border border-slate-200'
            }`}
          >
            <Gavel className="w-3.5 h-3.5" />
            <span>Sold Players Register ({soldPlayers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('UNSOLD')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'UNSOLD'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-[#0B1437] border border-slate-200'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Unsold Register ({unsoldPlayers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('SQUADS')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'SQUADS'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white hover:bg-slate-100 text-[#0B1437] border border-slate-200'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Team-Wise Updated Squads</span>
          </button>
        </div>

        {/* Global Search Input within Report */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search star, role, team..."
            className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38] transition"
          />
        </div>
      </div>

      {/* ---------------- TAB 1: COMPLETE CHRONOLOGICAL AUCTION LOG ---------------- */}
      {activeTab === 'CHRONO' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between text-xs text-[#475569] shadow-sm">
            <span>
              Showing sequential order of all <strong className="text-[#0B1437]">{chronologicalLog.length}</strong> players brought to the hammer.
            </span>
          </div>

          {chronologicalLog.length === 0 ? (
            <div className="text-center py-12 text-[#475569] bg-white rounded-2xl border border-slate-200">
              No auction events logged in this session yet.
            </div>
          ) : (
            <div className="space-y-2">
              {chronologicalLog
                .filter((log) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.toLowerCase();
                  return (
                    log.name.toLowerCase().includes(q) ||
                    log.role.toLowerCase().includes(q) ||
                    (log.soldTo && log.soldTo.toLowerCase().includes(q))
                  );
                })
                .map((log) => {
                  const franchise = log.soldTo ? FRANCHISES[log.soldTo] : null;
                  return (
                    <div
                      key={log.id}
                      className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 font-mono font-bold text-[11px] text-[#475569] flex items-center justify-center border border-slate-200 shrink-0">
                          #{log.order}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#0B1437] text-sm">{log.name}</span>
                            {log.isOverseas && <Plane className="w-3 h-3 text-blue-600" />}
                          </div>
                          <span className="text-[10px] text-[#475569]">
                            {log.role} • Base: ₹{((log.basePrice || 20) / 100).toFixed(2)} Cr
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {log.status === 'SOLD' && franchise ? (
                          <div className="flex items-center gap-2">
                            <FranchiseLogo code={franchise.code} size="xs" />
                            <span className="font-mono font-black text-sm text-emerald-700">
                              ₹{((log.soldAmount || 0) / 100).toFixed(2)} Cr
                            </span>
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold px-1.5 py-0.2 rounded uppercase">
                              SOLD
                            </span>
                          </div>
                        ) : (
                          <span className="bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                            UNSOLD
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: SOLD PLAYERS REGISTER ---------------- */}
      {activeTab === 'SOLD' && (
        <div className="space-y-3">
          {soldPlayers.length === 0 ? (
            <div className="text-center py-12 text-[#475569] bg-white rounded-2xl border border-slate-200">
              No players sold in this session yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {soldPlayers
                .filter((p) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.toLowerCase();
                  return (
                    p.name.toLowerCase().includes(q) ||
                    p.role.toLowerCase().includes(q) ||
                    (p.soldTo && p.soldTo.toLowerCase().includes(q))
                  );
                })
                .map((p) => {
                  const franchise = p.soldTo ? FRANCHISES[p.soldTo] : null;
                  return (
                    <div
                      key={p.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5 relative overflow-hidden shadow-sm"
                    >
                      {franchise && (
                        <div
                          className="absolute left-0 top-0 bottom-0 w-1.5"
                          style={{ backgroundColor: franchise.primaryColor }}
                        />
                      )}
                      <div className="pl-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0B1437] text-sm">{p.name}</span>
                          {franchise && (
                            <FranchiseLogo code={franchise.code} size="xs" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-[#475569] mt-0.5">
                          <span>{p.role}</span>
                          <span>•</span>
                          <span>{p.country}</span>
                          {p.isOverseas && <Plane className="w-3 h-3 text-blue-600" />}
                        </div>
                      </div>

                      <div className="pl-2 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                        <span className="text-[10px] text-[#475569]">
                          Base: ₹{((p.basePrice || 20) / 100).toFixed(2)} Cr
                        </span>
                        <span className="font-mono font-black text-emerald-700 text-sm">
                          ₹{((p.soldAmount || 0) / 100).toFixed(2)} Cr
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: UNSOLD PLAYERS REGISTER ---------------- */}
      {activeTab === 'UNSOLD' && (
        <div className="space-y-3">
          {unsoldPlayers.length === 0 ? (
            <div className="text-center py-12 text-[#475569] bg-white rounded-2xl border border-slate-200">
              No unsold players recorded in this session.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {unsoldPlayers
                .filter((p) => {
                  if (!searchQuery.trim()) return true;
                  const q = searchQuery.toLowerCase();
                  return (
                    p.name.toLowerCase().includes(q) ||
                    p.role.toLowerCase().includes(q) ||
                    (p.country && p.country.toLowerCase().includes(q))
                  );
                })
                .map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center justify-between text-xs shadow-sm"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#0B1437] text-sm">{p.name}</span>
                        {p.isOverseas && <Plane className="w-3 h-3 text-blue-600" />}
                      </div>
                      <span className="text-[10px] text-[#475569]">
                        {p.role} • {p.country} • Set: {p.set || 'Accelerated'}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-rose-600 font-bold block text-xs">UNSOLD</span>
                      <span className="text-[10px] text-[#475569] font-mono">
                        Base: ₹{((p.basePrice || 20) / 100).toFixed(2)} Cr
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 4: TEAM-WISE UPDATED SQUADS ---------------- */}
      {activeTab === 'SQUADS' && (
        <div className="space-y-4">
          {/* Franchise Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
            <button
              onClick={() => setSelectedFranchise('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                selectedFranchise === 'ALL'
                  ? 'ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-black shadow-sm'
                  : 'bg-white border border-slate-200 text-[#0B1437] hover:bg-slate-100'
              }`}
            >
              All 10 Franchises
            </button>
            {FRANCHISE_LIST.map((f) => (
              <button
                key={f.code}
                onClick={() => setSelectedFranchise(f.code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap border ${
                  selectedFranchise === f.code
                    ? 'ring-2 text-[#0B1437]'
                    : 'bg-white border-slate-200 text-[#475569] hover:text-[#0B1437]'
                }`}
                style={{
                  backgroundColor: selectedFranchise === f.code ? `${f.primaryColor}20` : undefined,
                  borderColor: selectedFranchise === f.code ? f.primaryColor : undefined,
                }}
              >
                {f.code}
              </button>
            ))}
          </div>

          {/* Squad Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {FRANCHISE_LIST.filter(
              (f) => selectedFranchise === 'ALL' || selectedFranchise === f.code
            ).map((f) => {
              const teamState = roomState?.teams?.[f.code];
              const squad = teamState?.squad || [];
              const isRetainedStar = (p: { isRetained?: boolean; set?: string; id?: string }) =>
                p.isRetained === true || p.set === 'Retained' || p.id?.startsWith('ret_');

              const retained = squad.filter(isRetainedStar);

              // Merge newly bought players from team squad and room soldPlayers
              const squadBought = squad.filter((p) => !isRetainedStar(p));
              const historyBought = soldPlayers.filter((p) => {
                if (isRetainedStar(p)) return false;
                const s = (p.soldTo || '').toString().trim().toUpperCase();
                return (
                  s === f.code ||
                  s === f.name.toUpperCase() ||
                  s === f.shortName.toUpperCase()
                );
              });

              const boughtMap = new Map<string, BoughtPlayer>();
              squadBought.forEach((p) => boughtMap.set(p.name.trim().toLowerCase(), p));
              historyBought.forEach((p) => {
                if (!boughtMap.has(p.name.trim().toLowerCase())) {
                  boughtMap.set(p.name.trim().toLowerCase(), p);
                }
              });
              const bought = Array.from(boughtMap.values());
              const totalSquadCount = retained.length + bought.length;
              const totalOverseasCount = [
                ...retained.filter((p) => p.isOverseas),
                ...bought.filter((p) => p.isOverseas),
              ].length;

              return (
                <div
                  key={f.code}
                  className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-3 relative overflow-hidden"
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-2"
                    style={{ backgroundColor: f.primaryColor }}
                  />

                  {/* Team Header */}
                  <div className="pl-2 flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2.5">
                      <FranchiseLogo code={f.code} size="md" className="shadow" />
                      <div>
                        <h3 className="font-black text-sm text-[#0B1437]">{f.name}</h3>
                        <div className="flex items-center gap-2 text-[10px] text-[#475569]">
                          <span>Squad: <strong className="text-[#0B1437]">{totalSquadCount}/25</strong></span>
                          <span>•</span>
                          <span>Overseas: <strong className="text-[#8A6518]">{totalOverseasCount}/8</strong></span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-[#475569] block uppercase font-bold">Purse Left</span>
                      <span className="font-mono font-black text-emerald-700 text-sm">
                        {formatIndianCurrency(teamState?.remainingPurse ?? 0)}
                      </span>
                    </div>
                  </div>

                  {/* Newly Bought in Live Auction */}
                  <div className="pl-2 space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                      Newly Bought in Auction ({bought.length})
                    </span>
                    {bought.length === 0 ? (
                      <p className="text-[11px] text-[#475569] italic py-1">No players bought in live auction yet.</p>
                    ) : (
                      <div className="space-y-1">
                        {bought.map((p) => (
                          <div
                            key={p.id}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#0B1437]">{p.name}</span>
                              <span className="text-[9px] text-[#475569] uppercase">({p.role})</span>
                              {p.isOverseas && <Plane className="w-3 h-3 text-blue-600" />}
                            </div>
                            <span className="font-mono font-black text-emerald-700 text-xs">
                              ₹{((p.soldAmount || 0) / 100).toFixed(2)} Cr
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pre-Retained Stars */}
                  <div className="pl-2 space-y-1.5 pt-2 border-t border-slate-200">
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 block">
                      Pre-Retained Stars ({retained.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {retained.map((p) => (
                        <span
                          key={p.id}
                          className="bg-slate-50 px-2 py-0.5 rounded text-[10px] text-[#0B1437] border border-slate-200 font-medium"
                        >
                          {p.name} <span className="text-[#475569]">({p.role})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

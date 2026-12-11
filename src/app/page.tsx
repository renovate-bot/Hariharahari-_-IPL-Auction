'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Gavel,
  Shield,
  Trophy,
  Users,
  ArrowRight,
  Settings,
  Sparkles,
  Zap,
  Play,
  Download,
  Upload,
  Layers,
  FileSpreadsheet,
  Dice5,
  SkipForward,
  Radio,
  ExternalLink,
  Calendar,
  Lock,
  LogOut,
} from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { getStoredUser, saveStoredUser, SUPER_ADMIN_EMAIL, StoredSession } from '@/lib/utils';
import { AuctionPoolMode, BiddingPermission, Player } from '@/types/auction';
import { FRANCHISE_LIST } from '@/data/franchises';
import { PlayerPoolUploader, UploadTarget } from '@/components/arena/PlayerPoolUploader';
import { LoginModal } from '@/components/auth/LoginModal';
import { AdminSchedulerDeck } from '@/components/admin/AdminSchedulerDeck';
import { AllSquadsInspector } from '@/components/arena/AllSquadsInspector';
import { ConductedAuctionsReport } from '@/components/arena/ConductedAuctionsReport';
import { AuctionPoolDrawer } from '@/components/AuctionPoolDrawer';
import { PoolLaunchModeModal } from '@/components/PoolLaunchModeModal';
import {
  ensurePlayerSetMetadata,
  normalizeSetCode,
  normalizeShortlistKey,
  readLocalShortlistKeys,
  writeLocalShortlistKeys,
} from '@/lib/setUtils';

type ActiveTab = 'JOIN' | 'SCHEDULES' | 'CREATE' | 'SOLO' | 'SQUADS' | 'POOLS' | 'REPORTS';

export default function HomePage() {
  const router = useRouter();
  const { createRoom, setIdentity, initSocket, room } = useAuctionStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('SQUADS');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [teamAccessCode, setTeamAccessCode] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isSoloLaunching, setIsSoloLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadInitialTarget, setUploadInitialTarget] = useState<UploadTarget>('RETAINED_SQUADS');
  const [globalPoolPlayers, setGlobalPoolPlayers] = useState<Player[]>([]);
  const [isPoolDrawerOpen, setIsPoolDrawerOpen] = useState(false);
  const [isSoloModeModalOpen, setIsSoloModeModalOpen] = useState(false);
  const [reopenSoloModalAfterPool, setReopenSoloModalAfterPool] = useState(false);

  // Room Configuration Form
  const [initialPurse, setInitialPurse] = useState(10000); // 10000 Lakhs = ₹100 Cr
  const [maxSquadSize, setMaxSquadSize] = useState(25);
  const [minSquadSize, setMinSquadSize] = useState(18);
  const [maxOverseas, setMaxOverseas] = useState(8);
  const [rtmCardsPerTeam, setRtmCardsPerTeam] = useState(2);
  const [bidTimerSeconds, setBidTimerSeconds] = useState(15);
  const [biddingPermission, setBiddingPermission] =
    useState<BiddingPermission>('ANY_MEMBER');
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

  useEffect(() => {
    const session = getStoredUser();
    if (session.userName) setUserName(session.userName);
    if (session.userEmail) setUserEmail(session.userEmail);
    setIsSuperAdmin(session.isAdmin || session.userEmail?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());

    if (session.userName && session.userEmail) {
      // Verify role & privileges strictly server-side against PostgreSQL
      fetch('/api/user/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: session.userName, email: session.userEmail }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.user) {
            setIsSuperAdmin(!!data.user.isAdmin);
          }
        })
        .catch((err) => console.warn('Could not sync user with server:', err));
    }

    // Prompt login if name or email missing
    if (!session.userName || !session.userEmail) {
      setIsLoginOpen(true);
    }

    fetchGlobalPool();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      const urlCode = params.get('code');

      if (urlRoom) {
        setJoinCode(urlRoom.toUpperCase());
        setActiveTab('JOIN');
      }
      if (urlCode) {
        setTeamAccessCode(urlCode.toUpperCase());
        setActiveTab('JOIN');
      }

      const urlTab = params.get('tab');
      if (urlTab === 'REPORTS') {
        setActiveTab('REPORTS');
      }

      const savedCode = localStorage.getItem('ipl_active_room_code');
      if (savedCode && !urlRoom) {
        setActiveRoomCode(savedCode);
        initSocket(savedCode);
      }
    }
  }, [initSocket]);

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const displayName = userName.trim();
    const email = userEmail.trim() || `${displayName.toLowerCase().replace(/\s+/g, '_')}@ipl.test`;

    if (!displayName) {
      setErrorMsg('Please enter your Display Name');
      return;
    }
    if (!joinCode.trim()) {
      setErrorMsg('Please enter a 6-character room code');
      return;
    }
    if (!teamAccessCode.trim()) {
      setErrorMsg('Please enter your Team Access PIN (e.g. CSK-4821) or SPEC-XXXX for Spectators');
      return;
    }

    setIsJoining(true);
    const code = joinCode.trim().toUpperCase();
    const pin = teamAccessCode.trim().toUpperCase();

    saveStoredUser(displayName, email);
    setIdentity(displayName);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ipl_active_room_code', code);
      sessionStorage.setItem(`ipl_team_pin_${code}`, pin);
    }

    try {
      const res = await useAuctionStore.getState().joinRoom(code, displayName, email, pin);
      if (res.success) {
        router.push(`/room/${code}/arena`);
      } else {
        setErrorMsg(res.error || 'Failed to join room. Verify your code and team access PIN.');
        setIsJoining(false);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed');
      setIsJoining(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim()) {
      setIsLoginOpen(true);
      return;
    }

    setIsCreating(true);
    setErrorMsg(null);
    saveStoredUser(userName.trim(), userEmail.trim());
    setIdentity(userName.trim());

    try {
      const res = await createRoom(userName.trim(), {
        initialPurse,
        maxSquadSize,
        minSquadSize,
        maxOverseas,
        rtmCardsPerTeam,
        bidTimerSeconds,
        biddingPermission,
      });

      if (res.success && res.roomCode) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('ipl_active_room_code', res.roomCode);
        }
        // Guarantee session row exists in PostgreSQL on creation
        await fetch('/api/auctions/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomCode: res.roomCode,
            mode: 'MULTIPLAYER',
            hostEmail: userEmail.trim().toLowerCase(),
            hostName: userName.trim(),
            settings: {
              initialPurse,
              maxSquadSize,
              minSquadSize,
              maxOverseas,
              rtmCardsPerTeam,
              bidTimerSeconds,
              biddingPermission,
            },
          }),
        }).catch(console.warn);

        router.push(`/room/${res.roomCode}/lobby`);
      } else {
        setErrorMsg(res.error || 'Failed to create auction room');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setIsCreating(false);
    }
  };

  const fetchGlobalPool = async () => {
    try {
      const res = await fetch('/api/global/upload', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success && Array.isArray(data.auctionPool)) {
        const localKeys = readLocalShortlistKeys();
        const serverHasShortlist = data.auctionPool.some((p: any) => !!p.isShortlisted);

        const mapped: Player[] = data.auctionPool.map((p: any, idx: number) => {
          const meta = ensurePlayerSetMetadata(p, idx + 1);
          const isShortlisted = serverHasShortlist
            ? !!p.isShortlisted
            : localKeys.has(normalizeShortlistKey(p.name));
          return {
            id: `global_${idx}_${normalizeShortlistKey(p.name).replace(/[^a-z0-9]/g, '_')}`,
            name: p.name,
            role: p.role,
            country: p.country || 'India',
            isOverseas: !!p.isOverseas,
            basePrice: Number(p.basePrice) || 30,
            set: meta.setCode,
            setNo: meta.setNo,
            setCode: meta.setCode,
            cappedStatus: p.cappedStatus,
            isShortlisted,
            previousTeam: p.previousTeam || null,
            statsSummary: `Base Price: ₹${((Number(p.basePrice) || 30) / 100).toFixed(2)} Cr`,
            status: 'UPCOMING',
            imageUrl: p.imageUrl,
          };
        });
        writeLocalShortlistKeys(mapped);
        setGlobalPoolPlayers(mapped);
      }
    } catch (err) {
      console.warn('Could not load global auction pool:', err);
    }
  };

  const handleToggleGlobalShortlist = async (options: {
    playerId?: string;
    setCode?: string;
    shortlisted?: boolean;
  }) => {
    const updates: Array<{ name?: string; setCode?: string; isShortlisted: boolean }> = [];
    const nextPlayers = globalPoolPlayers.map((p) => {
      if (options.playerId && p.id === options.playerId) {
        const nextVal =
          typeof options.shortlisted === 'boolean' ? options.shortlisted : !p.isShortlisted;
        updates.push({ name: p.name, isShortlisted: nextVal });
        return { ...p, isShortlisted: nextVal };
      }
      if (
        options.setCode &&
        normalizeSetCode(p.setCode || p.set) === normalizeSetCode(options.setCode)
      ) {
        const nextVal = typeof options.shortlisted === 'boolean' ? options.shortlisted : true;
        return { ...p, isShortlisted: nextVal };
      }
      return p;
    });

    if (options.setCode) {
      const nextVal = typeof options.shortlisted === 'boolean' ? options.shortlisted : true;
      updates.push({ setCode: normalizeSetCode(options.setCode), isShortlisted: nextVal });
    }

    setGlobalPoolPlayers(nextPlayers);
    writeLocalShortlistKeys(nextPlayers);

    try {
      const res = await fetch('/api/global/shortlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (!data?.success) {
        return { success: false, error: data?.error || 'Failed to update shortlist' };
      }
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error updating shortlist',
      };
    }
  };

  // 1-Click Solo Test Launch (after Pool Mode selection)
  const handleLaunchSoloTest = async (selectedPoolMode: AuctionPoolMode = 'FULL') => {
    const name = userName.trim() || 'Solo Auctioneer';
    const email = userEmail.trim().toLowerCase() || 'solo@ipl.local';
    setIsSoloLaunching(true);
    setErrorMsg(null);
    saveStoredUser(name, email);
    setIdentity(name);

    try {
      // Ensure backend global shortlist mirrors current UI selection before room creation
      const localShortlistUpdates = globalPoolPlayers.map((p) => ({
        name: p.name,
        isShortlisted: !!p.isShortlisted,
      }));
      if (localShortlistUpdates.length > 0) {
        await fetch('/api/global/shortlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates: localShortlistUpdates }),
        }).catch(() => {});
      }

      const res = await createRoom(name, {
        initialPurse: 10000,
        maxSquadSize: 25,
        minSquadSize: 18,
        maxOverseas: 8,
        rtmCardsPerTeam: 2,
        bidTimerSeconds: 15,
        biddingPermission: 'ANY_MEMBER',
      });

      if (res.success && res.roomCode) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('ipl_active_room_code', res.roomCode);
        }
        // Guarantee Solo Test session is created in PostgreSQL immediately on start
        await fetch('/api/auctions/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomCode: res.roomCode,
            mode: 'SOLO',
            hostEmail: email,
            hostName: name,
            settings: {
              initialPurse: 10000,
              maxSquadSize: 25,
              minSquadSize: 18,
              maxOverseas: 8,
              rtmCardsPerTeam: 2,
              bidTimerSeconds: 15,
              biddingPermission: 'ANY_MEMBER',
            },
          }),
        }).catch(console.warn);

        // Launch Solo room in chosen Pool Mode at PRE_START (Set 1 ready to start)
        await useAuctionStore.getState().enterArena({ poolMode: selectedPoolMode });
        setIsSoloModeModalOpen(false);
        router.push(`/room/${res.roomCode}/arena`);
      } else {
        setErrorMsg(res.error || 'Failed to initialize solo test room');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Solo launch failed');
    } finally {
      setIsSoloLaunching(false);
    }
  };

  const applyPreset = (preset: 'MEGA' | 'MINI' | 'BLITZ') => {
    if (preset === 'MEGA') {
      setInitialPurse(12000);
      setMaxSquadSize(25);
      setMinSquadSize(18);
      setMaxOverseas(8);
      setRtmCardsPerTeam(2);
      setBidTimerSeconds(15);
    } else if (preset === 'MINI') {
      setInitialPurse(4000);
      setMaxSquadSize(18);
      setMinSquadSize(15);
      setMaxOverseas(8);
      setRtmCardsPerTeam(1);
      setBidTimerSeconds(15);
    } else if (preset === 'BLITZ') {
      setInitialPurse(10000);
      setMaxSquadSize(20);
      setMinSquadSize(16);
      setMaxOverseas(8);
      setRtmCardsPerTeam(2);
      setBidTimerSeconds(10);
    }
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden ipl-stadium-bg text-[#0B1437] flex flex-col justify-between selection:bg-[#EAD7A8] selection:text-[#0B1437] font-sans">
      {/* Subtle Daylight Floodlight Wash */}
      <div className="fixed inset-0 pointer-events-none opacity-40">
        <div className="absolute top-0 left-1/4 w-[700px] h-[500px] bg-[#E8D5A3]/18 rounded-full blur-[140px]" />
        <div className="absolute top-10 right-1/4 w-[600px] h-[600px] bg-sky-200/20 rounded-full blur-[140px]" />
      </div>

      {/* Broadcast Navigation Header */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xl px-3 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 relative z-20 shadow-sm text-[#0B1437]">
        <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="ipl-slant px-3 py-1 ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-xs sm:text-sm tracking-wider uppercase shadow-sm flex items-center gap-1.5 shrink-0">
              <Trophy className="w-4 h-4" />
              <span>TATA IPL 2027</span>
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-black text-sm sm:text-lg tracking-wide text-[#0B1437] uppercase flex items-center gap-2 truncate">
                <span>LIVE AUCTION STUDIO</span>
                <span className="text-[10px] bg-rose-600 text-white font-display font-black px-1.5 py-0.2 rounded uppercase animate-pulse shrink-0">
                  LIVE
                </span>
              </h1>
              <p className="text-[11px] text-[#475569] font-sans font-medium hidden sm:block">
                TATA IPL 2027 Official Franchise Auction Stage
              </p>
            </div>
          </div>

          {/* Mobile Compact User Trigger */}
          <div className="lg:hidden shrink-0">
            {userEmail ? (
              <button
                onClick={() => setIsLoginOpen(true)}
                className="min-h-[44px] flex items-center gap-1.5 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-xl text-xs cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full ipl-gold-gradient flex items-center justify-center font-display font-black text-xs text-[#0B1437]">
                  {userName.slice(0, 1).toUpperCase() || 'U'}
                </span>
                <span className="font-bold text-[#0B1437] max-w-[80px] truncate">{userName}</span>
              </button>
            ) : (
              <button
                onClick={() => setIsLoginOpen(true)}
                className="min-h-[44px] ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-xs px-3 py-1.5 rounded-xl shadow-sm transition cursor-pointer uppercase"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Global Hub Navigation Tabs (Horizontally Scrollable on Mobile) & Desktop User Profile */}
        <div className="flex items-center gap-3 min-w-0">
          <nav className="flex items-center gap-1 bg-slate-100 border border-slate-200 p-1 rounded-xl text-xs font-display font-bold uppercase tracking-wider overflow-x-auto no-scrollbar max-w-full">
            <button
              onClick={() => setActiveTab('SQUADS')}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'SQUADS'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#0B1437] hover:bg-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>All Squads</span>
            </button>

            <button
              onClick={() => setActiveTab('JOIN')}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'JOIN'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#0B1437] hover:bg-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-[#A67C23]" />
              <span>Join Stage</span>
            </button>

            <button
              onClick={() => setActiveTab('SCHEDULES')}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'SCHEDULES'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#0B1437] hover:bg-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[#A67C23]" />
              <span>{isSuperAdmin ? 'Admin & Schedules' : 'Schedules'}</span>
            </button>

            <button
              onClick={() => setActiveTab('CREATE')}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'CREATE'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#0B1437] hover:bg-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-[#475569]" />
              <span>Create Arena</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('SOLO');
                setIsSoloModeModalOpen(true);
              }}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'SOLO'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#8A6518] hover:bg-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Solo Test</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPoolDrawerOpen(true)}
              className="min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer bg-white text-[#8A6518] border border-[#DFC98E] hover:bg-[#FAF7EF]"
              title="Browse Uploaded Auction Pool by Set & Star Shortlist Players"
            >
              <Layers className="w-3.5 h-3.5 text-[#A67C23]" />
              <span>Auction Pool ({globalPoolPlayers.length})</span>
              {globalPoolPlayers.filter((p) => !!p.isShortlisted).length > 0 && (
                <span className="px-1.5 py-0.2 rounded ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-black text-[10px] leading-tight">
                  ★{globalPoolPlayers.filter((p) => !!p.isShortlisted).length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('REPORTS')}
              className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'REPORTS'
                  ? 'ipl-gold-gradient text-[#0B1437] border border-[#C59B38] font-black shadow-sm'
                  : 'text-[#0B1437] hover:bg-white'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Conducted Auctions</span>
            </button>

            {isSuperAdmin && (
              <button
                onClick={() => {
                  setUploadInitialTarget('RETAINED_SQUADS');
                  setIsUploadModalOpen(true);
                }}
                className="ipl-slant min-h-[40px] shrink-0 px-3 py-1.5 transition flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-display font-black shadow-sm cursor-pointer ml-1 uppercase tracking-wider"
                title="Upload Current Squad or Auction Pool to Server"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Catalog</span>
              </button>
            )}
          </nav>

          {/* Desktop User Persona Badge */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {userEmail ? (
              <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-sans">
                <div className="w-6 h-6 rounded-full ipl-gold-gradient flex items-center justify-center font-display font-black text-xs text-[#0B1437]">
                  {userName.slice(0, 1).toUpperCase() || 'U'}
                </div>
                <div className="text-left">
                  <span className="font-bold text-[#0B1437] block leading-none">{userName}</span>
                  <span className="text-[10px] text-[#475569] font-mono">{userEmail}</span>
                </div>
                {isSuperAdmin ? (
                  <span className="text-[9px] ipl-gold-gradient text-[#0B1437] font-display font-black px-1.5 py-0.2 rounded uppercase">
                    ADMIN
                  </span>
                ) : (
                  <span className="text-[9px] bg-slate-200 text-[#0B1437] font-display font-bold px-1.5 py-0.2 rounded uppercase">
                    MEMBER
                  </span>
                )}
                <button
                  onClick={() => setIsLoginOpen(true)}
                  title="Switch account"
                  className="text-[10px] text-[#475569] hover:text-[#B45309] underline ml-1 cursor-pointer"
                >
                  Switch
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsLoginOpen(true)}
                className="min-h-[44px] ipl-gold-gradient border border-[#B45309] text-[#0B1437] font-display font-black text-xs px-4 py-1.5 rounded-xl shadow-sm transition cursor-pointer uppercase"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 mx-auto w-full px-4 sm:px-6 py-6 relative z-10 flex flex-col ${
          activeTab === 'SQUADS' || activeTab === 'REPORTS' ? 'max-w-[1720px]' : 'max-w-5xl justify-center'
        }`}
      >
        {errorMsg && (
          <div className="max-w-md mx-auto w-full mb-6 p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-700 text-center animate-in fade-in">
            {errorMsg}
          </div>
        )}

        {/* TAB 1: JOIN AUCTION ROOM */}
        {activeTab === 'JOIN' && (
          <div className="max-w-md mx-auto w-full ipl-broadcast-panel border-2 border-[#DFC98E] rounded-2xl p-5 sm:p-6 shadow-xl animate-in fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl ipl-gold-gradient border border-[#C59B38] flex items-center justify-center text-[#0B1437] shadow-sm">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-display font-black text-[#0B1437] uppercase tracking-wide">Join Live Auction</h3>
                <p className="text-xs text-[#475569]">Enter your 6-letter room code and franchise access PIN.</p>
              </div>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-1">
                  Your Display Name
                </label>
                <input
                  type="text"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="e.g. MS Dhoni"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-bold text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#475569] mb-1">
                  6-Letter Room Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. GLZ8PJ"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-center text-lg font-mono font-black text-[#8A6518] tracking-widest placeholder-slate-400 focus:outline-none focus:border-[#C59B38] transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Team Access PIN / Code
                  </label>
                  <span className="text-[10px] text-[#8A6518] font-mono font-semibold">e.g. CSK-4821 or SPEC-XXXX</span>
                </div>
                <input
                  type="text"
                  required
                  value={teamAccessCode}
                  onChange={(e) => setTeamAccessCode(e.target.value.toUpperCase())}
                  placeholder="e.g. CSK-4821"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-center text-base font-mono font-black text-blue-700 tracking-wider placeholder-slate-400 focus:outline-none focus:border-blue-500 transition"
                />
                <p className="text-[11px] text-[#475569] mt-1">
                  Locks your seat to that franchise table. Enter SPEC-XXXX for Spectator access.
                </p>
              </div>

              <button
                type="submit"
                disabled={isJoining}
                className="ipl-slant min-h-[48px] w-full ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-display font-black py-3 text-sm flex items-center justify-center gap-2 transition shadow-[0_6px_20px_rgba(197,155,56,0.2)] cursor-pointer uppercase tracking-wider"
              >
                <span>{isJoining ? 'Connecting & Locking Seat...' : 'Enter Live Auction'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* TAB: SCHEDULED AUCTIONS & ADMIN DECK */}
        {activeTab === 'SCHEDULES' && (
          <div className="max-w-4xl mx-auto w-full">
            <AdminSchedulerDeck />
          </div>
        )}

        {/* TAB 2: CREATE CUSTOM AUCTION ROOM */}
        {activeTab === 'CREATE' && (
          <div className="max-w-2xl mx-auto w-full ipl-broadcast-panel border-2 border-[#DFC98E] rounded-2xl p-5 sm:p-6 shadow-xl animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl ipl-gold-gradient border border-[#C59B38] flex items-center justify-center text-[#0B1437] shadow-sm">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-black text-[#0B1437] uppercase tracking-wide">Create Custom Auction</h3>
                  <p className="text-xs text-[#475569]">Configure purse, squad limits & launch your live room.</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('MEGA')}
                  className="min-h-[36px] bg-slate-100 hover:bg-[#FAF7EF] border border-slate-200 hover:border-[#DFC98E] text-[11px] font-bold px-2.5 py-1 rounded text-[#0B1437] cursor-pointer"
                >
                  Mega (₹120 Cr)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('MINI')}
                  className="min-h-[36px] bg-slate-100 hover:bg-[#FAF7EF] border border-slate-200 hover:border-[#DFC98E] text-[11px] font-bold px-2.5 py-1 rounded text-[#0B1437] cursor-pointer"
                >
                  Mini (₹40 Cr)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('BLITZ')}
                  className="min-h-[36px] bg-slate-100 hover:bg-[#FAF7EF] border border-slate-200 hover:border-[#DFC98E] text-[11px] font-bold px-2.5 py-1 rounded text-[#0B1437] cursor-pointer"
                >
                  Blitz
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <div className="flex justify-between font-bold text-[#0B1437] text-xs mb-1">
                  <span>Initial Team Purse:</span>
                  <span className="text-[#8A6518] text-sm font-black">₹{(initialPurse / 100).toFixed(0)} Crores</span>
                </div>
                <input
                  type="range"
                  min={3000}
                  max={15000}
                  step={500}
                  value={initialPurse}
                  onChange={(e) => setInitialPurse(Number(e.target.value))}
                  className="w-full accent-[#C59B38] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-bold text-[#475569] block mb-1">Max Squad</label>
                  <input
                    type="number"
                    value={maxSquadSize}
                    onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-lg p-2 text-[#0B1437] font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#475569] block mb-1">Min Squad</label>
                  <input
                    type="number"
                    value={minSquadSize}
                    onChange={(e) => setMinSquadSize(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-lg p-2 text-[#0B1437] font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#475569] block mb-1">Max Overseas</label>
                  <input
                    type="number"
                    value={maxOverseas}
                    onChange={(e) => setMaxOverseas(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-300 rounded-lg p-2 text-[#0B1437] font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="ipl-slant min-h-[48px] w-full ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-display font-black py-3 text-sm flex items-center justify-center gap-2 transition shadow-[0_6px_20px_rgba(197,155,56,0.2)] cursor-pointer mt-2 uppercase tracking-wider"
              >
                <span>{isCreating ? 'Creating Room...' : 'Create Auction Room & Open Lobby'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: 1-CLICK SOLO TEST MODE */}
        {activeTab === 'SOLO' && (
          <div className="max-w-xl mx-auto w-full ipl-broadcast-panel border-2 border-[#DFC98E] rounded-2xl p-5 sm:p-6 shadow-xl animate-in fade-in">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl ipl-gold-gradient border border-[#C59B38] flex items-center justify-center text-[#0B1437] shadow-sm">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-display font-black text-[#0B1437] uppercase tracking-wide">Solo Broadcast Practice</h3>
                <p className="text-xs text-[#475569]">Run full Set-by-Set IPL auction simulations anytime.</p>
              </div>
            </div>

            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-[#0B1437] mb-5 leading-relaxed">
              <div className="flex items-start gap-2">
                <Dice5 className="w-4 h-4 text-[#A67C23] shrink-0 mt-0.5" />
                <span><strong>Strict Set-by-Set Draw:</strong> Draws players randomly inside Regular Sets (1–12) and Accelerated Sets (13–19).</span>
              </div>
              <div className="flex items-start gap-2">
                <SkipForward className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span><strong>Full Gavel Controls:</strong> Hammer SOLD, UNSOLD, Skip, Pause, or Switch Sets cleanly.</span>
              </div>
              <div className="flex items-start gap-2">
                <Zap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span><strong>Quick Franchise Bid Pod:</strong> Log bids for any of the 10 franchises during solo runs.</span>
              </div>
            </div>

            <button
              onClick={() => setIsSoloModeModalOpen(true)}
              disabled={isSoloLaunching}
              className="ipl-slant min-h-[48px] w-full ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-display font-black py-3.5 text-sm flex items-center justify-center gap-2 transition shadow-[0_6px_20px_rgba(197,155,56,0.2)] cursor-pointer uppercase tracking-wider"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isSoloLaunching ? 'Launching Solo Arena...' : 'Select Pool & Start Solo Auction'}</span>
            </button>
          </div>
        )}

        {/* TAB: SQUADS & ROSTERS SHOWCASE */}
        {activeTab === 'SQUADS' && (
          <div className="w-full">
            <AllSquadsInspector activeRoomCode={activeRoomCode} />
          </div>
        )}

        {/* TAB: CONDUCTED AUCTIONS & MASTER REPORTS */}
        {activeTab === 'REPORTS' && (
          <div className="w-full">
            <ConductedAuctionsReport />
          </div>
        )}

        {/* TAB 5: CSVs & PLAYER POOLS (STRICTLY 2 OPTIONS: CURRENT SQUAD & AUCTION POOL) */}
        {activeTab === 'POOLS' && (
          <div className="max-w-3xl mx-auto w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-xl animate-in fade-in text-[#0B1437]">
            <div className="flex items-center justify-between gap-3 mb-5 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#DFC98E] flex items-center justify-center text-[#A67C23]">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#0B1437]">CSV Data Upload & Ingestion</h3>
                  <p className="text-xs text-[#475569]">Upload or download spreadsheets for Current Squads and the Auction Pool.</p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setUploadInitialTarget('RETAINED_SQUADS');
                    setIsUploadModalOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2 px-3 rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Squad</span>
                </button>
                <button
                  onClick={() => {
                    setUploadInitialTarget('AUCTION_POOL');
                    setIsUploadModalOpen(true);
                  }}
                  className="ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-black text-xs py-2 px-3 rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Pool</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Option 1: Current Squad CSV */}
              <div className="bg-slate-50 border border-blue-200 hover:border-blue-400 rounded-xl p-5 flex flex-col justify-between transition">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded border border-blue-200">
                      Option 1
                    </span>
                    <span className="text-[10px] text-[#475569] font-medium">
                      10 Franchises • 184 Stars
                    </span>
                  </div>
                  <h4 className="font-black text-base text-[#0B1437] mb-1.5 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" />
                    <span>Current Squad CSV</span>
                  </h4>
                  <p className="text-xs text-[#475569] mb-4 leading-relaxed">
                    Pre-populates each franchise with their retained stars (Gaikwad, Samson, Kohli, Bumrah, Narine) and calculates exact remaining purses from ₹130 Cr.
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
                  <button
                    onClick={() => {
                      setUploadInitialTarget('RETAINED_SQUADS');
                      setIsUploadModalOpen(true);
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Current Squad</span>
                  </button>

                  <a
                    href="/ipl_2027_retained_players.csv"
                    download="ipl_2027_retained_players.csv"
                    className="w-full bg-white hover:bg-slate-100 text-[#0B1437] font-bold text-xs py-2 px-3 rounded-xl border border-slate-300 flex items-center justify-center gap-1.5 transition text-center"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Current Squad CSV</span>
                  </a>
                </div>
              </div>

              {/* Option 2: Auction Pool CSV */}
              <div className="bg-slate-50 border border-[#DFC98E] hover:border-[#C59B38] rounded-xl p-5 flex flex-col justify-between transition">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] bg-white text-[#8A6518] font-bold px-2 py-0.5 rounded border border-[#DFC98E]">
                      Option 2
                    </span>
                    <span className="text-[10px] text-[#8A6518] font-bold">
                      188 Players • 19 Sets
                    </span>
                  </div>
                  <h4 className="font-black text-base text-[#0B1437] mb-1.5 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#A67C23]" />
                    <span>Auction Pool CSV</span>
                  </h4>
                  <p className="text-xs text-[#475569] mb-4 leading-relaxed">
                    The complete 188-player bidding pool spanning Regular Sets 1–12 (BA1–FA2) and Role-Grouped Accelerated Sets 13–19 (ACC-CAL–ACC-USP).
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200">
                  <button
                    onClick={() => {
                      setUploadInitialTarget('AUCTION_POOL');
                      setIsUploadModalOpen(true);
                    }}
                    className="w-full ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-black text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Auction Pool</span>
                  </button>

                  <a
                    href="/ipl_2027_auction_pool.csv"
                    download="ipl_2027_auction_pool.csv"
                    className="w-full bg-white hover:bg-slate-100 text-[#0B1437] font-bold text-xs py-2 px-3 rounded-xl border border-slate-300 flex items-center justify-center gap-1.5 transition text-center"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Pool CSV</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-10 max-w-4xl mx-auto w-full">
          <div className="ipl-broadcast-panel rounded-xl p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg ipl-gold-gradient flex items-center justify-center text-[#0B1437] shrink-0">
              <Dice5 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-display font-black text-xs text-[#0B1437] uppercase tracking-wider mb-0.5">
                Strict Set-by-Set Draw
              </h4>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                Random draws inside Regular Sets 1–12 and Accelerated Sets 13–19, plus Unsold Round.
              </p>
            </div>
          </div>

          <div className="ipl-broadcast-panel rounded-xl p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-display font-black text-xs text-[#0B1437] uppercase tracking-wider mb-0.5">
                Live Voice Battlefield
              </h4>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                1v1 hand-raise queue with private Franchise Huddles and Floor audio channels.
              </p>
            </div>
          </div>

          <div className="ipl-broadcast-panel rounded-xl p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-display font-black text-xs text-[#0B1437] uppercase tracking-wider mb-0.5">
                Authentic IPL Slabs
              </h4>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                Standard IPL bidding increments (+5L, +10L, +20L, +25L) and multi-sheet Excel exports.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Broadcast Footer */}
      <footer className="border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569] relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-display font-bold uppercase tracking-wider text-[#B45309]">TATA IPL 2027 LIVE AUCTION</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <button onClick={() => setActiveTab('SQUADS')} className="hover:text-[#0B1437] font-semibold cursor-pointer">All Squads</button>
          <button onClick={() => setActiveTab('JOIN')} className="hover:text-[#0B1437] font-semibold cursor-pointer">Join Stage</button>
          <button onClick={() => setActiveTab('SCHEDULES')} className="hover:text-[#0B1437] font-semibold cursor-pointer">Schedules</button>
          <button onClick={() => setActiveTab('CREATE')} className="hover:text-[#0B1437] font-semibold cursor-pointer">Create Arena</button>
          <button onClick={() => setActiveTab('SOLO')} className="hover:text-[#0B1437] font-semibold cursor-pointer">Solo Test</button>
          <button onClick={() => setActiveTab('REPORTS')} className="hover:text-[#0B1437] font-semibold cursor-pointer">Conducted Auctions</button>
        </div>
      </footer>

      {/* Upload Modal (Current Squad or Auction Pool) */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 bg-[#0B1437]/45 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in">
          <PlayerPoolUploader
            initialTarget={uploadInitialTarget}
            onClose={() => {
              setIsUploadModalOpen(false);
              fetchGlobalPool();
            }}
            roomCode={activeRoomCode || undefined}
          />
        </div>
      )}

      {/* Main Menu Auction Pool & Shortlist Drawer */}
      <AuctionPoolDrawer
        isOpen={isPoolDrawerOpen}
        onClose={() => {
          setIsPoolDrawerOpen(false);
          if (reopenSoloModalAfterPool) {
            setReopenSoloModalAfterPool(false);
            setIsSoloModeModalOpen(true);
          }
        }}
        players={globalPoolPlayers}
        activePlayerId={null}
        canManageShortlist={true}
        onToggleShortlist={handleToggleGlobalShortlist}
      />

      {/* Solo Test Pool Launch Mode Selection Modal (Full List vs Shortlisted Only) */}
      <PoolLaunchModeModal
        isOpen={isSoloModeModalOpen}
        onClose={() => setIsSoloModeModalOpen(false)}
        allPlayers={globalPoolPlayers}
        title="Launch Solo Test — Select Pool Mode"
        confirmLabel="Launch Solo Test"
        onOpenPoolDrawer={() => {
          setReopenSoloModalAfterPool(true);
          setIsPoolDrawerOpen(true);
        }}
        onConfirm={async (mode) => {
          await handleLaunchSoloTest(mode);
        }}
      />

      {/* Mandatory Initial Login Gate */}
      <LoginModal
        isOpen={isLoginOpen}
        allowClose={!!userName && !!userEmail}
        onClose={() => setIsLoginOpen(false)}
        onSuccess={(sess) => {
          setUserName(sess.userName);
          setUserEmail(sess.userEmail);
          setIsSuperAdmin(sess.isAdmin);
          setIsLoginOpen(false);
        }}
      />
    </div>
  );
}

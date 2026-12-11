'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Search,
  CheckCircle,
  Gavel,
  RefreshCw,
  ArrowLeft,
  ExternalLink,
  Plane,
} from 'lucide-react';
import Link from 'next/link';
import { FRANCHISES, FRANCHISE_LIST } from '@/data/franchises';
import { FranchiseCode, PlayerRole } from '@/types/auction';
import { formatIndianCurrency } from '@/lib/utils';
import { PlayingXIBuilderModal } from './PlayingXIBuilderModal';
import { useAuctionStore } from '@/store/auctionStore';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { getFranchiseTheme, BroadcastCricketSilhouette } from '@/lib/franchiseThemes';

interface MasterPlayer {
  id: string;
  name: string;
  teamCode: FranchiseCode;
  role: PlayerRole;
  country: string;
  isOverseas: boolean;
  soldAmount: number; // in Lakhs
  priceCr?: number;
  isRetained: boolean;
  acquisitionTag?: string;
  imageUrl?: string;
  statsSummary?: string;
}

interface TeamPurseSummary {
  remainingPurse: number;
  spentLakhs: number;
  retainedCount: number;
  overseasCount: number;
  vacantSlots: number;
  maxOverseasSlots: number;
}

interface AllSquadsInspectorProps {
  activeRoomCode?: string | null;
}

export const AllSquadsInspector: React.FC<AllSquadsInspectorProps> = ({ activeRoomCode }) => {
  const { franchiseCode: userFranchise } = useAuctionStore();
  const [allSquadPlayers, setAllSquadPlayers] = useState<MasterPlayer[]>([]);
  const [teamPurses, setTeamPurses] = useState<Record<string, TeamPurseSummary>>({});
  const [selectedFranchise, setSelectedFranchise] = useState<FranchiseCode | 'ALL'>('ALL');
  const [roleFilter, setRoleFilter] = useState<PlayerRole | 'ALL'>('ALL');
  const [acquisitionFilter, setAcquisitionFilter] = useState<'ALL' | 'RETAINED' | 'BOUGHT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [playingXIFranchise, setPlayingXIFranchise] = useState<FranchiseCode | null>(null);

  const fetchSquads = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/global/upload');
      const data = await res.json();
      if (data.success && Array.isArray(data.retainedSquads)) {
        const formatted: MasterPlayer[] = data.retainedSquads.map((p: any, idx: number) => ({
          id: `master_p_${idx}`,
          name: p.name,
          teamCode: p.team,
          role: p.role,
          country: p.country,
          isOverseas: !!p.isOverseas,
          soldAmount: p.price || 0,
          priceCr: p.priceCr || (p.price || 0) / 100,
          isRetained: true,
          acquisitionTag: p.tag,
          imageUrl: p.imageUrl,
          statsSummary: `${p.tag ? `${p.tag} • ` : ''}Retained by ${p.team} for ₹${((p.price || 0) / 100).toFixed(2)} Cr`,
        }));
        setAllSquadPlayers(formatted);
        if (data.teamPurses) {
          setTeamPurses(data.teamPurses);
        }
      }
    } catch (err) {
      console.warn('Error fetching master squads', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSquads();
  }, []);

  // Filter players
  const filteredPlayers = useMemo(() => {
    return allSquadPlayers.filter((p) => {
      const matchesTeam = selectedFranchise === 'ALL' || p.teamCode === selectedFranchise;
      const matchesRole = roleFilter === 'ALL' || p.role === roleFilter;
      const matchesAcquisition =
        acquisitionFilter === 'ALL' ||
        (acquisitionFilter === 'RETAINED' && p.isRetained) ||
        (acquisitionFilter === 'BOUGHT' && !p.isRetained);
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.teamCode.toLowerCase().includes(q);

      return matchesTeam && matchesRole && matchesAcquisition && matchesSearch;
    });
  }, [allSquadPlayers, selectedFranchise, roleFilter, acquisitionFilter, searchQuery]);

  const singleTeamPurses = selectedFranchise !== 'ALL' ? teamPurses[selectedFranchise] : null;
  const singleFranchise = selectedFranchise !== 'ALL' ? FRANCHISES[selectedFranchise] : null;

  const countByRole = (role: PlayerRole) => {
    if (selectedFranchise === 'ALL') {
      return allSquadPlayers.filter((p) => p.role === role).length;
    }
    return allSquadPlayers.filter((p) => p.teamCode === selectedFranchise && p.role === role).length;
  };

  const totalRetainedCount = allSquadPlayers.filter((p) => p.isRetained).length;
  const totalBoughtCount = allSquadPlayers.filter((p) => !p.isRetained).length;

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Top Header Card matching Live Room Squads */}
      <div className="border border-slate-200 bg-white backdrop-blur-xl px-6 py-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md text-[#0B1437]">
        <div className="flex items-center gap-4 flex-wrap">
          {activeRoomCode && (
            <Link
              href={`/room/${activeRoomCode}/arena`}
              className="ipl-slant flex items-center gap-1.5 text-xs text-[#0B1437] font-display font-black transition ipl-gold-gradient border border-[#B45309] px-3.5 py-1.5 shadow-sm uppercase tracking-wider"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Live Arena</span>
            </Link>
          )}

          <div className="flex items-center gap-2.5">
            <div className="ipl-slant w-9 h-9 ipl-gold-gradient border border-[#C59B38] text-[#0B1437] flex items-center justify-center font-display font-black shadow-sm">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-display font-extrabold text-[#0B1437] leading-tight uppercase tracking-wider flex items-center gap-2">
                All Franchises Squad Roster
                <span className="font-mono text-xs text-[#8A6518] bg-white px-2 py-0.5 rounded border border-[#DFC98E]">
                  {activeRoomCode || 'IPL 2027'}
                </span>
              </h1>
              <p className="text-[11px] text-[#475569] font-sans">
                Official Match Center Roster Sheet • Retained &amp; Auction-Bought Squads
              </p>
            </div>
          </div>
        </div>

        {/* Global Summary Badge */}
        <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3.5 py-1.5 rounded-xl text-xs shrink-0 font-display">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[#475569] font-bold uppercase tracking-wider">
            Total Players: <strong className="text-[#0B1437]">{allSquadPlayers.length}</strong>
          </span>
          <span className="text-slate-400">•</span>
          <span className="text-blue-700 font-semibold">{totalRetainedCount} Retained</span>
          <span className="text-slate-400">•</span>
          <span className="text-emerald-700 font-semibold">{totalBoughtCount} Bought</span>
        </div>
      </div>

      {/* Franchise Tabs (All 10 Teams + All Filter) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        <button
          onClick={() => setSelectedFranchise('ALL')}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-display font-black text-xs uppercase tracking-wider whitespace-nowrap transition border cursor-pointer ${
            selectedFranchise === 'ALL'
              ? 'ipl-gold-gradient text-[#0B1437] border-[#B45309] shadow-sm'
              : 'bg-white border-slate-200 text-[#475569] hover:text-[#0B1437] hover:bg-slate-50'
          }`}
        >
          All 10 Franchises ({allSquadPlayers.length})
        </button>

        {FRANCHISE_LIST.map((f) => {
          const isSelected = selectedFranchise === f.code;
          const squadCount = allSquadPlayers.filter((p) => p.teamCode === f.code).length;

          return (
            <button
              key={f.code}
              onClick={() => setSelectedFranchise(f.code)}
              className={`min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-display font-bold whitespace-nowrap transition border-2 cursor-pointer uppercase ${
                isSelected
                  ? 'shadow-md text-[#0B1437]'
                  : 'bg-white border-slate-200 text-[#0B1437] hover:bg-slate-50'
              }`}
              style={{
                backgroundColor: isSelected ? `${f.primaryColor}15` : undefined,
                borderColor: isSelected ? f.primaryColor : undefined,
              }}
            >
              <FranchiseLogo code={f.code} size="xs" />
              <span>{f.shortName}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200 text-[#0B1437] font-mono font-black">
                {squadCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Team Overview Header Card (when single team chosen) */}
      {singleFranchise && (
        <div
          className="p-5 rounded-2xl border-2 relative overflow-hidden shadow-lg transition bg-white text-[#0B1437]"
          style={{
            borderColor: singleFranchise.primaryColor,
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div className="flex items-center gap-3.5">
              <FranchiseLogo code={singleFranchise.code} size="lg" className="shadow-md" />
              <div>
                <h2 className="text-2xl font-black text-[#0B1437]">{singleFranchise.name}</h2>
                <p className="text-xs text-[#475569] font-medium">
                  {singleFranchise.city} • Official IPL Franchise
                </p>
              </div>
            </div>

            {/* Metrics Grid & Playing XI Button */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {(() => {
                const teamCount = allSquadPlayers.filter((p) => p.teamCode === singleFranchise.code).length;
                const osCount = allSquadPlayers.filter((p) => p.teamCode === singleFranchise.code && p.isOverseas).length;
                const availSlots = Math.max(0, 25 - teamCount);
                const availOs = Math.max(0, 8 - osCount);
                const remPurse = singleTeamPurses?.remainingPurse ?? 13000;
                const spentLakhs = singleTeamPurses?.spentLakhs ?? Math.max(0, 13000 - remPurse);
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-[#475569] block">Remaining Purse</span>
                      <span className="text-sm sm:text-base font-black text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatIndianCurrency(remPurse)}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-[#475569] block">Spent</span>
                      <span className="text-sm sm:text-base font-black text-rose-600 tabular-nums whitespace-nowrap">
                        {formatIndianCurrency(spentLakhs)}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-[#475569] block">Total Squad</span>
                      <span className="text-sm sm:text-base font-black text-[#0B1437] tabular-nums whitespace-nowrap">
                        {teamCount} / 25
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-[#475569] block">Slots Left</span>
                      <span className="text-sm sm:text-base font-black text-blue-700 tabular-nums whitespace-nowrap">
                        {availSlots}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 col-span-2 sm:col-span-1">
                      <span className="text-[10px] uppercase font-bold text-[#475569] block">Overseas</span>
                      <span className="text-sm sm:text-base font-black text-[#B45309] tabular-nums whitespace-nowrap">
                        {osCount}/8 ({availOs} left)
                      </span>
                    </div>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => setPlayingXIFranchise(singleFranchise.code)}
                className={`px-4 py-3 rounded-xl font-black text-xs flex items-center gap-2 shadow-sm transition cursor-pointer whitespace-nowrap ${
                  userFranchise === singleFranchise.code
                    ? 'ipl-gold-gradient border border-[#B45309] text-[#0B1437]'
                    : 'bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-300'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>{userFranchise === singleFranchise.code ? 'Form Playing XI' : 'View Playing XI'}</span>
              </button>
            </div>
          </div>

          {/* Role Balance Breakdown Pill Bar */}
          <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-[#475569] text-[11px] uppercase tracking-wider">Role Balance:</span>
            <span className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-[#475569] font-medium">
              Batters: <strong className="text-[#0B1437]">{countByRole('BAT')}</strong>
            </span>
            <span className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-[#475569] font-medium">
              Keepers: <strong className="text-[#0B1437]">{countByRole('WK')}</strong>
            </span>
            <span className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-[#475569] font-medium">
              All-Rounders: <strong className="text-[#0B1437]">{countByRole('AR')}</strong>
            </span>
            <span className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 text-[#475569] font-medium">
              Bowlers: <strong className="text-[#0B1437]">{countByRole('BOWL')}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        {/* Role Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#475569] font-bold uppercase text-[10px] mr-1">Role:</span>
          {(['ALL', 'BAT', 'WK', 'AR', 'BOWL'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                roleFilter === r
                  ? 'ipl-gold-gradient border border-[#B45309] text-[#0B1437] font-black'
                  : 'bg-slate-100 text-[#475569] hover:text-[#0B1437] border border-slate-200'
              }`}
            >
              {r === 'ALL'
                ? 'All Roles'
                : r === 'BAT'
                ? 'Batters (BAT)'
                : r === 'WK'
                ? 'Wicketkeepers (WK)'
                : r === 'AR'
                ? 'All-Rounders (AR)'
                : 'Bowlers (BOWL)'}
            </button>
          ))}
        </div>

        {/* Acquisition Filter Pills */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[#475569] font-bold uppercase text-[10px] mr-1">Type:</span>
          <button
            onClick={() => setAcquisitionFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
              acquisitionFilter === 'ALL'
                ? 'bg-slate-200 text-[#0B1437] border border-slate-300'
                : 'text-[#475569] hover:text-[#0B1437]'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setAcquisitionFilter('RETAINED')}
            className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
              acquisitionFilter === 'RETAINED' ? 'bg-blue-600 text-white shadow' : 'text-[#475569] hover:text-[#0B1437]'
            }`}
          >
            Retained
          </button>
          <button
            onClick={() => setAcquisitionFilter('BOUGHT')}
            className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
              acquisitionFilter === 'BOUGHT' ? 'bg-emerald-600 text-white shadow' : 'text-[#475569] hover:text-[#0B1437]'
            }`}
          >
            Auction Bought
          </button>
        </div>

        {/* Search Box */}
        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search player, country, team..."
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38]"
          />
        </div>
      </div>

      {/* Players Grid with Broadcast Silhouette Avatar Placeholders */}
      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-[#475569] flex flex-col items-center justify-center gap-2 shadow-sm">
          <RefreshCw className="w-6 h-6 animate-spin text-[#A67C23]" />
          <span>Loading official franchise squads...</span>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-[#475569] shadow-sm">
          <Users className="w-12 h-12 mx-auto mb-2 opacity-30" />
          <p className="font-bold text-[#0B1437] text-sm">No players found matching current filters</p>
          <p className="text-xs text-[#475569] mt-1">
            Either no players have been acquired yet for this franchise, or your search query yielded no results.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredPlayers.map((player, idx) => {
            const franchise = FRANCHISES[player.teamCode];
            const theme = getFranchiseTheme(player.teamCode);

            return (
              <div
                key={`${player.id}-${player.teamCode}-${idx}`}
                style={{ borderColor: franchise.primaryColor }}
                className="bg-white border-2 rounded-2xl overflow-hidden flex flex-col justify-between shadow-md hover:shadow-xl transition-all duration-300 group relative"
              >
                {/* Top Broadcast Franchise Header Banner with Watermark */}
                <div
                  className="relative px-3 py-1.5 flex items-center justify-between overflow-hidden shadow-sm"
                  style={{ background: theme.primaryGradient }}
                >
                  <div className="flex items-center gap-1.5 relative z-10">
                    <FranchiseLogo code={theme.code} size="xs" />
                    <span
                      className="font-display font-black text-xs uppercase tracking-wider"
                      style={{ color: theme.textColor }}
                    >
                      {theme.shortName}
                    </span>
                  </div>

                  <span
                    className="font-display font-extrabold text-sm opacity-75 tracking-wider uppercase relative z-10"
                    style={{ color: theme.textColor }}
                  >
                    {theme.code}
                  </span>
                </div>

                {/* Middle: Image or Authentic Broadcast Cricket Silhouette */}
                <div className="relative aspect-[4/3] bg-gradient-to-b from-slate-50 via-white to-white overflow-hidden flex items-center justify-center border-b border-slate-200">
                  {player.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={player.imageUrl}
                      alt={player.name}
                      className="w-full h-full object-contain object-bottom group-hover:scale-105 transition-transform duration-300 relative z-10"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    /* Authentic Cricket Jersey Avatar */
                    <BroadcastCricketSilhouette
                      code={theme.code}
                      size="md"
                      className="relative z-10"
                    />
                  )}

                  {/* Top-Left Ribbon: Gold RETAINED (+ TRADED) or Green AUCTION BUY */}
                  <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1">
                    {player.isRetained ? (
                      <span className="ipl-slant ipl-gold-gradient text-[#0B1437] font-display font-black text-[10px] px-2.5 py-0.5 tracking-wider uppercase shadow-sm flex items-center gap-1">
                        <CheckCircle className="w-2.5 h-2.5" />
                        <span>RETAINED</span>
                      </span>
                    ) : (
                      <span className="ipl-slant bg-emerald-600 text-white font-display font-black text-[10px] px-2.5 py-0.5 tracking-wider uppercase shadow-sm flex items-center gap-1">
                        <Gavel className="w-2.5 h-2.5" />
                        <span>AUCTION BUY</span>
                      </span>
                    )}
                    {player.acquisitionTag && (
                      <span className="ipl-slant bg-blue-600 text-white font-display font-black text-[9px] px-2 py-0.5 tracking-wider uppercase shadow-sm">
                        {player.acquisitionTag}
                      </span>
                    )}
                  </div>

                  {/* Top-Right: Role Badge */}
                  <div className="absolute top-2 right-2 z-20">
                    <span className="bg-white/95 border border-slate-200 text-[#8A6518] font-display font-black text-[10px] px-2 py-0.5 rounded uppercase tracking-wider shadow-sm">
                      {player.role}
                    </span>
                  </div>
                </div>

                {/* Bottom Crisp Nameplate */}
                <div className="p-3.5 flex flex-col justify-between flex-1 gap-2 bg-white">
                  <div>
                    {/* Player Name in bold Barlow Condensed */}
                    <h3 className="font-display font-extrabold text-base md:text-lg text-[#0B1437] group-hover:text-[#8A6518] transition truncate uppercase tracking-tight leading-tight">
                      {player.name}
                    </h3>

                    <div className="flex items-center gap-1.5 text-xs text-[#475569] mt-0.5 font-sans">
                      <span>{player.country}</span>
                      {player.isOverseas && (
                        <span className="ipl-slant ipl-gold-gradient border border-[#C59B38] text-[#0B1437] font-display font-black text-[9px] px-2 py-0.2 tracking-wider flex items-center gap-0.5 uppercase shadow-sm">
                          <Plane className="w-2.5 h-2.5" />
                          OVERSEAS
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bold Franchise-Colored Price Bar */}
                  <div
                    className="ipl-slant mt-1 px-3 py-1.5 flex items-center justify-between shadow-sm"
                    style={{
                      background: theme.bannerGradient,
                      color: theme.textColor,
                    }}
                  >
                    <span className="font-display font-bold text-[10px] uppercase tracking-wider opacity-85">
                      {player.isRetained ? 'RETAINED SLAB' : 'HAMMER PRICE'}
                    </span>
                    <span className="font-display font-black text-sm md:text-base tabular-nums tracking-tight">
                      {player.soldAmount ? formatIndianCurrency(player.soldAmount) : '₹18.00 CR'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* Playing XI Builder Modal */}
      {playingXIFranchise && (
        <PlayingXIBuilderModal
          franchiseCode={playingXIFranchise}
          squad={allSquadPlayers
            .filter((p) => p.teamCode === playingXIFranchise)
            .map((p) => ({
              id: p.id,
              name: p.name,
              role: p.role,
              country: p.country,
              isOverseas: p.isOverseas,
              basePrice: p.soldAmount || 20,
              statsSummary: p.statsSummary || `Official squad member of ${p.teamCode}`,
              set: 'Accelerated' as const,
              previousTeam: null,
              status: 'SOLD' as const,
              soldTo: p.teamCode,
              soldAmount: p.soldAmount,
              isRetained: p.isRetained,
              imageUrl: p.imageUrl,
            }))}
          onClose={() => setPlayingXIFranchise(null)}
          roomCode={activeRoomCode || 'GLOBAL'}
          isReadOnly={userFranchise !== playingXIFranchise}
          userAssignedFranchise={userFranchise}
        />
      )}
    </div>
  );
};

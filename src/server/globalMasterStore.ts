import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';
import { FranchiseCode, Player, PlayerRole } from '@/types/auction';
import { FRANCHISE_LIST } from '@/data/franchises';
import { SEED_PLAYERS } from '@/data/players';
import { IPL_2027_MINI_AUCTION_PURSE_DEFAULTS } from './rules';
import { ensurePlayerSetMetadata, resolveSetMetadata } from '@/lib/setUtils';

export interface GlobalRetainedPlayer {
  name: string;
  team: FranchiseCode;
  role: PlayerRole;
  country: string;
  isOverseas: boolean;
  price: number; // in Lakhs
  priceCr?: number;
  tag?: string;
  imageUrl?: string;
}

export interface GlobalAuctionPoolPlayer {
  name: string;
  role: PlayerRole;
  country: string;
  isOverseas: boolean;
  basePrice: number; // in Lakhs
  set: string;
  setNo?: number;
  setCode?: string;
  origSrNo?: number;
  origSetNo?: number;
  origSetCode?: string;
  phase?: 'REGULAR' | 'ACCELERATED' | 'UNSOLD_ROUND';
  cappedStatus?: string;
  isShortlisted?: boolean;
  previousTeam?: FranchiseCode | null;
  imageUrl?: string;
}

export interface GlobalMasterData {
  retainedSquads: GlobalRetainedPlayer[];
  auctionPool: GlobalAuctionPoolPlayer[];
  teamPurses: Record<
    FranchiseCode,
    { remainingPurse: number; spentLakhs: number; retainedCount: number; overseasCount: number; vacantSlots: number; maxOverseasSlots: number }
  >;
  lastUpdated: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const MASTER_FILE = path.join(DATA_DIR, 'global_master.json');

// Ensure directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Official TATA IPL 2027 purse reconciliations for default retained rosters
// (reflects official MI ₹2.35 Cr deduction, GT ₹9.05 Cr confirmed cap, PBKS ₹18.30 Cr pending Jansen refund)
const OFFICIAL_BASELINE_SPENT_BY_TEAM: Partial<Record<FranchiseCode, { rawSpent: number; officialPurse: number }>> = {
  MI: { rawSpent: 9740, officialPurse: 3025 },
  PBKS: { rawSpent: 10540, officialPurse: 1830 },
  GT: { rawSpent: 12075, officialPurse: 905 },
};

// Calculate team purses based on ₹130 Cr (13000L) total cap
export function calculatePursesFromRetained(retained: GlobalRetainedPlayer[]) {
  const TOTAL_CAP = 13000;
  const purses: Record<string, any> = {};

  FRANCHISE_LIST.forEach((f) => {
    purses[f.code] = {
      remainingPurse: IPL_2027_MINI_AUCTION_PURSE_DEFAULTS[f.code]?.remainingPurse ?? 13000,
      spentLakhs: 0,
      retainedCount: 0,
      overseasCount: 0,
      vacantSlots: 25,
      maxOverseasSlots: 8,
    };
  });

  retained.forEach((p) => {
    if (purses[p.team]) {
      purses[p.team].retainedCount += 1;
      if (p.isOverseas) purses[p.team].overseasCount += 1;
      purses[p.team].spentLakhs += p.price || 0;
    }
  });

  FRANCHISE_LIST.forEach((f) => {
    const p = purses[f.code];
    const baseline = OFFICIAL_BASELINE_SPENT_BY_TEAM[f.code];
    if (baseline && p.spentLakhs === baseline.rawSpent) {
      p.remainingPurse = baseline.officialPurse;
      p.spentLakhs = TOTAL_CAP - baseline.officialPurse;
    } else if (p.spentLakhs > 0) {
      p.remainingPurse = Math.max(0, TOTAL_CAP - p.spentLakhs);
    }
    p.vacantSlots = Math.max(0, 25 - p.retainedCount);
    p.maxOverseasSlots = Math.max(0, 8 - p.overseasCount);
  });

  return purses;
}

function loadDefaultAuctionPool(): GlobalAuctionPoolPlayer[] {
  const candidates = [
    path.join(process.cwd(), 'public/TATA_IPL_2027_Auction_Pool_188_Accelerated.csv'),
    path.join(process.cwd(), 'public/ipl_2027_auction_pool.csv'),
  ];

  for (const poolCsvPath of candidates) {
    if (!fs.existsSync(poolCsvPath)) continue;
    try {
      const csvContent = fs.readFileSync(poolCsvPath, 'utf8');
      const wb = XLSX.read(csvContent, { type: 'string' });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
      const parsedPool: GlobalAuctionPoolPlayer[] = rows
        .map((r, idx) => {
          const name = String(r.Name || r.name || '').trim();
          if (!name) return null;
          const country = String(r.Country || r.country || 'India').trim();
          const rawOs = String(r.IsOverseas ?? r.isOverseas ?? '').trim().toLowerCase();
          const isOverseas =
            rawOs === 'yes' || rawOs === 'true' || (rawOs === '' && country.toLowerCase() !== 'india');
          const resolvedSet = resolveSetMetadata(
            r.SetCode || r.setCode || r.Set || r.Pool || 'BA1',
            Number(r.SetNo ?? r.setNo) || undefined,
            idx + 1,
            r.Phase || r.phase
          );
          const origSrNo = Number(r.OrigSrNo ?? r.origSrNo ?? r['List Sr. No.'] ?? r['Sr.']) || idx + 1;
          const origSetNo = Number(r.OrigSetNo ?? r.origSetNo) || resolvedSet.setNo;
          const origSetCode = String(r.OrigSetCode || r.origSetCode || resolvedSet.setCode).trim().toUpperCase();
          const rawShortlisted = String(r.IsShortlisted ?? r.isShortlisted ?? '').trim().toLowerCase();
          return {
            name,
            role: String(r.Role || r.role || 'BAT').trim().toUpperCase() as PlayerRole,
            country,
            isOverseas,
            cappedStatus: String(
              r.CappedStatus || r.cappedStatus || (isOverseas ? 'Capped' : 'Uncapped')
            ).trim(),
            basePrice: Number(r.BasePrice ?? r.basePrice) || 30,
            set: resolvedSet.setCode,
            setNo: resolvedSet.setNo || idx + 1,
            setCode: resolvedSet.setCode,
            origSrNo,
            origSetNo,
            origSetCode,
            phase: resolvedSet.phase || 'REGULAR',
            isShortlisted: rawShortlisted === 'yes' || rawShortlisted === 'true',
            previousTeam: (r.PreviousTeam as FranchiseCode) || null,
            imageUrl: (r.ImageUrl as string) || undefined,
          } as GlobalAuctionPoolPlayer;
        })
        .filter((p): p is GlobalAuctionPoolPlayer => p !== null);

      const hasLegacyMarquee = parsedPool.some(
        (p) => (p.setCode || p.set || '').toUpperCase() === 'MARQUEE'
      );
      if (parsedPool.length > 0 && !hasLegacyMarquee) {
        return parsedPool;
      }
    } catch (err) {
      console.warn('[globalMasterStore] Error reading CSV pool:', err);
    }
  }

  // Canonical 188-player, 19-set fallback (guaranteed available in production builds)
  return SEED_PLAYERS.map((p, idx) => ({
    name: p.name,
    role: p.role,
    country: p.country,
    isOverseas: p.isOverseas,
    cappedStatus: p.cappedStatus,
    basePrice: p.basePrice,
    set: p.setCode || p.set,
    setNo: p.setNo,
    setCode: p.setCode || p.set,
    origSrNo: p.origSrNo ?? idx + 1,
    origSetNo: p.origSetNo ?? p.setNo,
    origSetCode: p.origSetCode || p.setCode || p.set,
    phase: p.phase || 'REGULAR',
    isShortlisted: !!p.isShortlisted,
    previousTeam: p.previousTeam || null,
    imageUrl: p.imageUrl,
  }));
}

function isLegacyDefaultPool(pool: GlobalAuctionPoolPlayer[] | undefined): boolean {
  if (!Array.isArray(pool) || pool.length === 0) return true;
  if (
    pool.length <= 90 &&
    pool.some((p) => {
      const code = String(p.setCode || p.set || '').trim().toUpperCase();
      return code === 'MARQUEE' || code === 'ACCELERATED' || code === 'BATTERS';
    })
  ) {
    return true;
  }
  if (
    pool.length === 282 &&
    pool.some((p) => (p.setNo ?? 0) === 39) &&
    !pool.some((p) => p.origSrNo != null || String(p.setCode || '').startsWith('ACC-'))
  ) {
    return true;
  }
  return false;
}

function loadDefaultRetainedSquads(): GlobalRetainedPlayer[] {
  const retained: GlobalRetainedPlayer[] = [];
  const retainedCsvPath = path.join(process.cwd(), 'public/ipl_2027_retained_players.csv');
  if (fs.existsSync(retainedCsvPath)) {
    const csvContent = fs.readFileSync(retainedCsvPath, 'utf8');
    const wb = XLSX.read(csvContent, { type: 'string' });
    const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
    rows.forEach((r) => {
      const team = (r.Team || r.Franchise || '').toUpperCase() as FranchiseCode;
      if (team && FRANCHISE_LIST.some((f) => f.code === team)) {
        retained.push({
          name: String(r.Name || '').trim(),
          team,
          role: (r.Role || 'BAT') as PlayerRole,
          country: String(r.Country || 'India').trim(),
          isOverseas: String(r.IsOverseas).toLowerCase() === 'yes' || String(r.IsOverseas) === 'true',
          price: Number(r.Price) || 0,
          priceCr: r.Price_Cr ? Number(r.Price_Cr) : (Number(r.Price) || 0) / 100,
          tag: r.Tag ? String(r.Tag).trim() : undefined,
          imageUrl: r.ImageUrl || undefined,
        });
      }
    });
  }
  return retained;
}

function isLegacyRetainedData(
  retained: GlobalRetainedPlayer[] | undefined,
  teamPurses: GlobalMasterData['teamPurses'] | undefined
): boolean {
  if (!Array.isArray(retained) || retained.length === 0) return true;
  if (retained.some((p) => p.name.trim().toLowerCase() === 'marco jansen' && p.team === 'PBKS')) {
    return true;
  }
  if (retained.some((p) => p.name.trim().toLowerCase().includes('gurnoor') && p.team === 'GT')) {
    return true;
  }
  if (retained.some((p) => p.name.trim().toLowerCase() === 'suryansh shedge' && p.team === 'PBKS')) {
    return true;
  }
  if (
    teamPurses?.MI?.remainingPurse === 3260 ||
    teamPurses?.PBKS?.remainingPurse === 1860 ||
    teamPurses?.GT?.remainingPurse === 875
  ) {
    return true;
  }
  return false;
}

// Initialize or load master data
export function getGlobalMasterData(): GlobalMasterData {
  if (fs.existsSync(MASTER_FILE)) {
    try {
      const raw = fs.readFileSync(MASTER_FILE, 'utf8');
      const parsed = JSON.parse(raw) as GlobalMasterData;
      let dirty = false;

      if (isLegacyDefaultPool(parsed.auctionPool)) {
        parsed.auctionPool = loadDefaultAuctionPool();
        dirty = true;
      } else if (Array.isArray(parsed.auctionPool)) {
        parsed.auctionPool = parsed.auctionPool.map((p, idx) => ({
          ...ensurePlayerSetMetadata(p, idx + 1),
          isShortlisted: !!p.isShortlisted,
        }));
      }

      if (isLegacyRetainedData(parsed.retainedSquads, parsed.teamPurses)) {
        parsed.retainedSquads = loadDefaultRetainedSquads();
        parsed.teamPurses = calculatePursesFromRetained(parsed.retainedSquads);
        dirty = true;
      } else {
        parsed.teamPurses = calculatePursesFromRetained(parsed.retainedSquads);
      }

      if (dirty) {
        parsed.lastUpdated = new Date().toISOString();
        fs.writeFileSync(MASTER_FILE, JSON.stringify(parsed, null, 2), 'utf8');
      }
      return parsed;
    } catch (e) {
      console.warn('Error reading global_master.json, regenerating from canonical pool', e);
    }
  }

  // Load from existing CSVs
  const retained = loadDefaultRetainedSquads();

  const pool = loadDefaultAuctionPool();
  const teamPurses = calculatePursesFromRetained(retained);
  const data: GlobalMasterData = {
    retainedSquads: retained,
    auctionPool: pool,
    teamPurses,
    lastUpdated: new Date().toISOString(),
  };

  fs.writeFileSync(MASTER_FILE, JSON.stringify(data, null, 2), 'utf8');
  return data;
}

// Update Global Retained Squads
export function updateGlobalRetainedSquads(
  players: GlobalRetainedPlayer[],
  mode: 'APPEND' | 'REPLACE' = 'REPLACE'
): GlobalMasterData {
  const current = getGlobalMasterData();

  let updatedRetained: GlobalRetainedPlayer[] = [];
  if (mode === 'APPEND') {
    const existingNames = new Set(current.retainedSquads.map((p) => p.name.trim().toLowerCase()));
    const newItems = players.filter((p) => !existingNames.has(p.name.trim().toLowerCase()));
    updatedRetained = [...current.retainedSquads, ...newItems];
  } else {
    // Replace: replace players for the uploaded teams, keeping unaffected teams
    const uploadedTeams = new Set(players.map((p) => p.team));
    const preserved = current.retainedSquads.filter((p) => !uploadedTeams.has(p.team));
    updatedRetained = [...preserved, ...players];
  }

  const teamPurses = calculatePursesFromRetained(updatedRetained);
  const data: GlobalMasterData = {
    ...current,
    retainedSquads: updatedRetained,
    teamPurses,
    lastUpdated: new Date().toISOString(),
  };

  fs.writeFileSync(MASTER_FILE, JSON.stringify(data, null, 2), 'utf8');

  // Also update public CSVs
  writeRetainedCsv(updatedRetained);
  return data;
}

// Update Global Auction Pool Shortlist Flags
export function updateGlobalPoolShortlist(
  updates: Array<{ name?: string; setCode?: string; isShortlisted: boolean }>
): GlobalMasterData {
  const current = getGlobalMasterData();
  const byName = new Map<string, boolean>();
  const bySet = new Map<string, boolean>();

  updates.forEach((u) => {
    if (u.name) {
      byName.set(u.name.trim().toLowerCase(), !!u.isShortlisted);
    } else if (u.setCode) {
      bySet.set(u.setCode.trim().toUpperCase(), !!u.isShortlisted);
    }
  });

  const updatedPool = (current.auctionPool || []).map((p, idx) => {
    const normalized = ensurePlayerSetMetadata(p, idx + 1);
    const pName = normalized.name.trim().toLowerCase();
    const pSet = (normalized.setCode || normalized.set || '').trim().toUpperCase();

    let nextShortlisted = !!normalized.isShortlisted;
    if (byName.has(pName)) {
      nextShortlisted = byName.get(pName)!;
    } else if (bySet.has(pSet)) {
      nextShortlisted = bySet.get(pSet)!;
    }
    return {
      ...normalized,
      isShortlisted: nextShortlisted,
    };
  });

  const data: GlobalMasterData = {
    ...current,
    auctionPool: updatedPool,
    lastUpdated: new Date().toISOString(),
  };

  fs.writeFileSync(MASTER_FILE, JSON.stringify(data, null, 2), 'utf8');
  writePoolCsv(updatedPool);
  return data;
}

// Update Global Auction Pool
export function updateGlobalAuctionPool(
  players: GlobalAuctionPoolPlayer[],
  mode: 'APPEND' | 'REPLACE' = 'REPLACE'
): GlobalMasterData {
  const current = getGlobalMasterData();
  const normalizedPlayers = players.map((p, idx) => ({
    ...ensurePlayerSetMetadata(p, idx + 1),
    isShortlisted: !!p.isShortlisted,
  }));

  let updatedPool: GlobalAuctionPoolPlayer[] = [];
  if (mode === 'APPEND') {
    const existingNames = new Set(current.auctionPool.map((p) => p.name.trim().toLowerCase()));
    const newItems = normalizedPlayers.filter((p) => !existingNames.has(p.name.trim().toLowerCase()));
    updatedPool = [...current.auctionPool, ...newItems];
  } else {
    updatedPool = normalizedPlayers;
  }

  const data: GlobalMasterData = {
    ...current,
    auctionPool: updatedPool,
    lastUpdated: new Date().toISOString(),
  };

  fs.writeFileSync(MASTER_FILE, JSON.stringify(data, null, 2), 'utf8');

  // Also update public pool CSV
  writePoolCsv(updatedPool);
  return data;
}

function writeRetainedCsv(players: GlobalRetainedPlayer[]) {
  const header = 'Name,Team,Role,Country,IsOverseas,Price,Price_Cr,Tag';
  const rows = players.map(
    (p) => `${p.name},${p.team},${p.role},${p.country},${p.isOverseas ? 'Yes' : 'No'},${p.price},${p.priceCr ?? (p.price / 100).toFixed(2)},${p.tag || ''}`
  );
  const csv = [header, ...rows].join('\n');
  fs.writeFileSync(path.join(process.cwd(), 'public/ipl_2027_retained_players.csv'), csv, 'utf8');
  fs.writeFileSync(path.join(process.cwd(), 'public/sample_retained_squads_template.csv'), csv, 'utf8');
}

function writePoolCsv(players: GlobalAuctionPoolPlayer[]) {
  const header = 'SetNo,SetCode,OrigSrNo,OrigSetNo,OrigSetCode,Name,Role,Country,IsOverseas,CappedStatus,BasePrice,Phase,IsShortlisted,PreviousTeam';
  const rows = players.map((p, idx) => {
    const resolved = resolveSetMetadata(p.setCode || p.set, p.setNo, idx + 1, p.phase);
    const origSrNo = p.origSrNo ?? idx + 1;
    const origSetNo = p.origSetNo ?? resolved.setNo;
    const origSetCode = p.origSetCode || resolved.setCode;
    return `${resolved.setNo},${resolved.setCode},${origSrNo},${origSetNo},${origSetCode},${p.name},${p.role},${p.country},${p.isOverseas ? 'Yes' : 'No'},${p.cappedStatus || (p.isOverseas ? 'Capped' : 'Uncapped')},${p.basePrice},${p.phase || resolved.phase || 'REGULAR'},${p.isShortlisted ? 'Yes' : 'No'},${p.previousTeam || ''}`;
  });
  const csv = [header, ...rows].join('\n');
  fs.writeFileSync(path.join(process.cwd(), 'public/ipl_2027_auction_pool.csv'), csv, 'utf8');
}

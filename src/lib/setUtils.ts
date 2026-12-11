import { AuctionSetInfo, Player, PlayerPoolPhase } from '@/types/auction';

/**
 * Canonical 19-Set IPL 2027 Auction Sequence:
 * Sets 1-12: Regular Sets (BA1 -> FA2)
 * Sets 13-19: Role-Grouped Accelerated Sets (ACC-CAL -> ACC-USP)
 */
export const SET_SEQUENCE: AuctionSetInfo[] = [
  { setNo: 1, setCode: 'BA1', label: 'Capped Batters 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 2, setCode: 'AL1', label: 'Capped All-Rounders 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 3, setCode: 'WK1', label: 'Capped Wicketkeepers 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 4, setCode: 'FA1', label: 'Capped Fast Bowlers 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 5, setCode: 'SP1', label: 'Capped Spinners 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 6, setCode: 'UBA1', label: 'Uncapped Batters 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 7, setCode: 'UAL1', label: 'Uncapped All-Rounders 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 8, setCode: 'UWK1', label: 'Uncapped Wicketkeepers 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 9, setCode: 'UFA1', label: 'Uncapped Fast Bowlers 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 10, setCode: 'USP1', label: 'Uncapped Spinners 1', phase: 'REGULAR', isAccelerated: false },
  { setNo: 11, setCode: 'AL2', label: 'Capped All-Rounders 2', phase: 'REGULAR', isAccelerated: false },
  { setNo: 12, setCode: 'FA2', label: 'Capped Fast Bowlers 2', phase: 'REGULAR', isAccelerated: false },
  { setNo: 13, setCode: 'ACC-CAL', label: 'Capped All-Rounders', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 14, setCode: 'ACC-CFA', label: 'Capped Fast Bowlers', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 15, setCode: 'ACC-UBA', label: 'Uncapped Batters', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 16, setCode: 'ACC-UAL', label: 'Uncapped All-Rounders', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 17, setCode: 'ACC-UWK', label: 'Uncapped Wicketkeepers', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 18, setCode: 'ACC-UFA', label: 'Uncapped Fast Bowlers', phase: 'ACCELERATED', isAccelerated: true },
  { setNo: 19, setCode: 'ACC-USP', label: 'Uncapped Spinners', phase: 'ACCELERATED', isAccelerated: true },
];

export const ACCELERATED_BUCKET_SEQUENCE: Array<{ setCode: string; label: string }> = [
  { setCode: 'ACC-CBA', label: 'Capped Batters' },
  { setCode: 'ACC-CAL', label: 'Capped All-Rounders' },
  { setCode: 'ACC-CWK', label: 'Capped Wicketkeepers' },
  { setCode: 'ACC-CFA', label: 'Capped Fast Bowlers' },
  { setCode: 'ACC-CSP', label: 'Capped Spinners' },
  { setCode: 'ACC-UBA', label: 'Uncapped Batters' },
  { setCode: 'ACC-UAL', label: 'Uncapped All-Rounders' },
  { setCode: 'ACC-UWK', label: 'Uncapped Wicketkeepers' },
  { setCode: 'ACC-UFA', label: 'Uncapped Fast Bowlers' },
  { setCode: 'ACC-USP', label: 'Uncapped Spinners' },
];

export const ACCELERATED_LABEL_MAP: Record<string, string> = {
  ...Object.fromEntries(ACCELERATED_BUCKET_SEQUENCE.map((b) => [b.setCode, b.label])),
  'UNSOLD-ACC': 'Unsold Accelerated Round',
};

const CANONICAL_SET_MAP = new Map<string, AuctionSetInfo>(
  SET_SEQUENCE.map((s) => [s.setCode, s])
);
const CANONICAL_SET_BY_NO = new Map<number, AuctionSetInfo>(
  SET_SEQUENCE.map((s) => [s.setNo, s])
);

const LEGACY_POOL_ORDER: Record<string, number> = {
  MARQUEE: 1,
  BATTERS: 2,
  ALLROUNDERS: 3,
  WICKETKEEPERS: 4,
  FASTBOWLERS: 5,
  SPINNERS: 6,
  UNCAPPEDBATTERS: 7,
  UNCAPPEDALLROUNDERS: 8,
  UNCAPPEDWICKETKEEPERS: 9,
  UNCAPPEDBOWLERS: 10,
  ACCELERATED: 13,
};

/**
 * Normalizes raw Set Code strings while preserving ACC-* and UNSOLD-ACC codes.
 */
export function normalizeSetCode(rawSet: unknown): string {
  if (!rawSet) return 'BA1';

  let str = String(rawSet)
    .trim()
    .toUpperCase()
    .replace(/\u0417|\u0437/g, '3')
    .replace(/\u0410|\u0430/g, 'A')
    .replace(/\u0412/g, 'B')
    .replace(/\u0415/g, 'E')
    .replace(/\u041A/g, 'K')
    .replace(/\u041C/g, 'M')
    .replace(/\u041D/g, 'H')
    .replace(/\u041E/g, 'O')
    .replace(/\u0420/g, 'P')
    .replace(/\u0421/g, 'C')
    .replace(/\u0422/g, 'T');

  const setPrefixMatch = str.match(/^(?:SET\s*)?\d+\s*[:\-–.]\s*([A-Z0-9\s\-]+)$/i);
  if (setPrefixMatch && setPrefixMatch[1]) {
    str = setPrefixMatch[1].trim();
  }

  const compactUpper = str.replace(/[\s_]+/g, '-');
  if (compactUpper === 'UNSOLD-ACC' || compactUpper === 'UNSOLDACC') {
    return 'UNSOLD-ACC';
  }
  const accMatch = compactUpper.match(/^ACC-?([CU]?(?:BA|AL|WK|FA|SP))$/);
  if (accMatch) {
    const suffix = accMatch[1];
    const normalizedSuffix =
      suffix.length === 2 ? `C${suffix}` : suffix;
    return `ACC-${normalizedSuffix}`;
  }

  const compact = str.replace(/[\s_-]+/g, '');
  const codeMatch = compact.match(/^(U?(?:BA|AL|WK|FA|SP))([0-9SILZOQGB]+)$/);
  if (codeMatch) {
    const prefix = codeMatch[1];
    const fixedDigits = codeMatch[2]
      .replace(/S/g, '5')
      .replace(/[IL]/g, '1')
      .replace(/Z/g, '2')
      .replace(/[OQ]/g, '0')
      .replace(/G/g, '6')
      .replace(/B/g, '8');
    return `${prefix}${fixedDigits}`;
  }

  return str || 'BA1';
}

export function isUnsoldRoundSet(setInfo?: Partial<AuctionSetInfo> | string | null): boolean {
  if (!setInfo) return false;
  if (typeof setInfo === 'string') {
    return normalizeSetCode(setInfo) === 'UNSOLD-ACC';
  }
  return (
    setInfo.isUnsoldRound === true ||
    setInfo.phase === 'UNSOLD_ROUND' ||
    normalizeSetCode(setInfo.setCode) === 'UNSOLD-ACC'
  );
}

export function isAcceleratedSet(
  setInfo?: Partial<AuctionSetInfo> | string | null,
  setNoOverride?: number
): boolean {
  if (!setInfo) return (setNoOverride ?? 0) >= 13;
  if (typeof setInfo === 'string') {
    const code = normalizeSetCode(setInfo);
    return code.startsWith('ACC-') || code === 'UNSOLD-ACC' || (setNoOverride ?? 0) >= 13;
  }
  if (isUnsoldRoundSet(setInfo)) return true;
  if (setInfo.isAccelerated || setInfo.phase === 'ACCELERATED') return true;
  const code = normalizeSetCode(setInfo.setCode || '');
  if (code.startsWith('ACC-')) return true;
  const no = setNoOverride ?? setInfo.setNo ?? 0;
  return no >= 13;
}

/**
 * Formats a concise human-readable label for a setCode
 */
export function formatSetLabel(setCode: string): string {
  const norm = normalizeSetCode(setCode);
  if (ACCELERATED_LABEL_MAP[norm]) return ACCELERATED_LABEL_MAP[norm];

  const canonical = CANONICAL_SET_MAP.get(norm);
  if (canonical) return canonical.label;

  const m = norm.match(/^(U?)(BA|AL|WK|FA|SP)(\d+)$/);
  if (m) {
    const uncapped = m[1] === 'U' ? 'Uncapped ' : 'Capped ';
    const catMap: Record<string, string> = {
      BA: 'Batters',
      AL: 'All-Rounders',
      WK: 'Wicketkeepers',
      FA: 'Fast Bowlers',
      SP: 'Spinners',
    };
    return `${uncapped}${catMap[m[2]] || m[2]} ${m[3]}`;
  }

  return norm;
}

/**
 * Infers deterministic numeric SetNo from a SetCode string.
 */
export function inferSetNoFromCode(rawCode: unknown, fallbackSetNo = 1): number {
  const code = normalizeSetCode(rawCode);
  if (code === 'UNSOLD-ACC') return 999;

  const canonical = CANONICAL_SET_MAP.get(code);
  if (canonical) return canonical.setNo;

  const accIdx = ACCELERATED_BUCKET_SEQUENCE.findIndex((b) => b.setCode === code);
  if (accIdx >= 0) {
    return 13 + accIdx;
  }

  const numberedMatch = code.match(/^(U?)(BA|AL|WK|FA|SP)(\d+)$/);
  if (numberedMatch) {
    const isUncapped = numberedMatch[1] === 'U';
    const catWeights: Record<string, number> = { BA: 1, AL: 2, WK: 3, FA: 4, SP: 5 };
    const round = parseInt(numberedMatch[3], 10);
    return (round - 1) * 10 + (isUncapped ? 5 : 0) + (catWeights[numberedMatch[2]] || 1);
  }

  const alphaKey = code.replace(/[^A-Z]/g, '');
  if (LEGACY_POOL_ORDER[alphaKey]) {
    return LEGACY_POOL_ORDER[alphaKey];
  }

  return fallbackSetNo > 0 ? fallbackSetNo : 1;
}

/**
 * Computes deterministic setNo, normalized setCode, label, and phase metadata for a pool player.
 */
export function resolveSetMetadata(
  rawSet: unknown,
  rawSetNo?: unknown,
  fallbackSetNo?: number,
  rawPhase?: unknown
): AuctionSetInfo {
  const trimmedRawSet = rawSet !== undefined && rawSet !== null ? String(rawSet).trim() : '';
  const explicitPhaseStr = rawPhase ? String(rawPhase).trim().toUpperCase() : '';

  const buildInfo = (setNo: number, setCode: string): AuctionSetInfo => {
    const isUnsold = setCode === 'UNSOLD-ACC' || explicitPhaseStr === 'UNSOLD_ROUND';
    const isAcc =
      !isUnsold &&
      (explicitPhaseStr === 'ACCELERATED' ||
        setCode.startsWith('ACC-') ||
        setNo >= 13);
    const phase: PlayerPoolPhase = isUnsold
      ? 'UNSOLD_ROUND'
      : isAcc
      ? 'ACCELERATED'
      : 'REGULAR';
    return {
      setNo,
      setCode,
      label: formatSetLabel(setCode),
      phase,
      isAccelerated: isAcc || isUnsold,
      isUnsoldRound: isUnsold,
    };
  };

  if (rawSetNo !== undefined && rawSetNo !== null && String(rawSetNo).trim() !== '') {
    const parsedNo = parseInt(String(rawSetNo).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(parsedNo) && parsedNo > 0) {
      const codeFromNo = CANONICAL_SET_BY_NO.get(parsedNo)?.setCode;
      const setCode = trimmedRawSet
        ? normalizeSetCode(trimmedRawSet)
        : codeFromNo || `SET${parsedNo}`;
      return buildInfo(parsedNo, setCode);
    }
  }

  const setCode = normalizeSetCode(trimmedRawSet || 'BA1');

  if (trimmedRawSet) {
    const embedded = trimmedRawSet.match(/^(?:SET\s*)?(\d+)\s*[:\-–.]/i);
    if (embedded && embedded[1]) {
      const n = parseInt(embedded[1], 10);
      if (!isNaN(n) && n > 0) {
        return buildInfo(n, setCode);
      }
    }
  }

  const canonical = CANONICAL_SET_MAP.get(setCode);
  if (canonical) {
    return buildInfo(canonical.setNo, canonical.setCode);
  }

  const inferred = inferSetNoFromCode(setCode, fallbackSetNo ?? 1);
  return buildInfo(inferred, setCode);
}

/**
 * Classifies an accelerated player (> Set 12) into its canonical role-grouped bucket:
 * ACC-CBA -> ACC-CAL -> ACC-CWK -> ACC-CFA -> ACC-CSP ->
 * ACC-UBA -> ACC-UAL -> ACC-UWK -> ACC-UFA -> ACC-USP
 */
export function classifyAcceleratedBucket(player: Player): string {
  const existingCode = normalizeSetCode(player.setCode || player.set || '');
  if (ACCELERATED_LABEL_MAP[existingCode] && existingCode !== 'UNSOLD-ACC') {
    return existingCode;
  }

  const origCode = normalizeSetCode(player.origSetCode || '');
  const cappedText = String(player.cappedStatus || '').toLowerCase();
  const isUncapped =
    cappedText.includes('uncapped') ||
    origCode.startsWith('U') ||
    existingCode.startsWith('U') ||
    existingCode.startsWith('ACC-U');

  const prefix = isUncapped ? 'U' : 'C';
  let cat: 'BA' | 'AL' | 'WK' | 'FA' | 'SP' = 'BA';

  if (player.role === 'BAT') cat = 'BA';
  else if (player.role === 'AR') cat = 'AL';
  else if (player.role === 'WK') cat = 'WK';
  else {
    const hint = `${origCode} ${existingCode} ${player.statsSummary || ''}`.toUpperCase();
    cat = hint.includes('SP') || hint.includes('SPIN') ? 'SP' : 'FA';
  }

  return `ACC-${prefix}${cat}`;
}

/**
 * Re-groups any shortlisted players with setNo > 12 into ordered ACC-CBA .. ACC-USP buckets,
 * skipping empty buckets, while preserving OrigSrNo, OrigSetNo, and OrigSetCode intact.
 */
export function applyAcceleratedGroupingForShortlist(players: Player[]): Player[] {
  const regularPlayers: Player[] = [];
  const acceleratedBucketMap = new Map<string, Player[]>();

  ACCELERATED_BUCKET_SEQUENCE.forEach((b) => acceleratedBucketMap.set(b.setCode, []));

  let maxRegularSetNo = 0;

  players.forEach((p, idx) => {
    const resolved = resolveSetMetadata(p.setCode || p.set, p.setNo, idx + 1, p.phase);
    const origSrNo = p.origSrNo ?? idx + 1;
    const origSetNo = p.origSetNo ?? resolved.setNo;
    const origSetCode = normalizeSetCode(p.origSetCode || resolved.setCode);

    if (resolved.setNo <= 12 && resolved.phase === 'REGULAR') {
      if (resolved.setNo > maxRegularSetNo) maxRegularSetNo = resolved.setNo;
      regularPlayers.push({
        ...p,
        setNo: resolved.setNo,
        setCode: resolved.setCode,
        set: resolved.setCode,
        origSrNo,
        origSetNo,
        origSetCode,
        phase: 'REGULAR',
      });
    } else {
      const bucketCode = classifyAcceleratedBucket({
        ...p,
        origSrNo,
        origSetNo,
        origSetCode,
      });
      const list = acceleratedBucketMap.get(bucketCode) || [];
      list.push({
        ...p,
        origSrNo,
        origSetNo,
        origSetCode,
        phase: 'ACCELERATED',
      });
      acceleratedBucketMap.set(bucketCode, list);
    }
  });

  let nextAccSetNo = Math.max(13, maxRegularSetNo + 1);
  const groupedAccPlayers: Player[] = [];

  for (const bucket of ACCELERATED_BUCKET_SEQUENCE) {
    const bucketPlayers = acceleratedBucketMap.get(bucket.setCode) || [];
    if (bucketPlayers.length === 0) continue;
    const assignedSetNo = nextAccSetNo++;
    bucketPlayers.forEach((bp) => {
      groupedAccPlayers.push({
        ...bp,
        setNo: assignedSetNo,
        setCode: bucket.setCode,
        set: bucket.setCode,
        phase: 'ACCELERATED',
      });
    });
  }

  return [...regularPlayers, ...groupedAccPlayers];
}

/**
 * Returns the active queue players for a room (respecting Unsold Round & Shortlisted accelerated grouping).
 */
export function getActiveQueuePlayersForRoom(room?: {
  allPlayers?: Player[];
  poolMode?: 'FULL' | 'SHORTLISTED';
  isUnsoldRound?: boolean;
} | null): Player[] {
  if (!room) return [];
  const all = room.allPlayers || [];
  if (room.isUnsoldRound) {
    return all.filter(
      (p) => p.phase === 'UNSOLD_ROUND' || normalizeSetCode(p.setCode || p.set) === 'UNSOLD-ACC'
    );
  }
  if (room.poolMode === 'SHORTLISTED') {
    return applyAcceleratedGroupingForShortlist(all.filter((p) => !!p.isShortlisted));
  }
  return all;
}

/**
 * Derives the ordered sequence of active sets for a given player pool,
 * sorted strictly ascending by setNo (preserving upload order on ties).
 */
export function getOrderedSetsForPool(players: Player[]): AuctionSetInfo[] {
  if (!players || players.length === 0) {
    return [SET_SEQUENCE[0]];
  }

  const seen = new Map<string, { info: AuctionSetInfo; firstSeenIdx: number }>();

  players.forEach((p, idx) => {
    const resolved = resolveSetMetadata(p.setCode || p.set, p.setNo, idx + 1, p.phase);
    const key = `${resolved.setNo}::${resolved.setCode}`;
    if (!seen.has(key)) {
      seen.set(key, {
        info: {
          setNo: resolved.setNo,
          setCode: resolved.setCode,
          label: resolved.label,
          phase: resolved.phase,
          isAccelerated: resolved.isAccelerated,
          isUnsoldRound: resolved.isUnsoldRound,
        },
        firstSeenIdx: idx,
      });
    }
  });

  return Array.from(seen.values())
    .sort((a, b) => {
      if (a.info.setNo !== b.info.setNo) {
        return a.info.setNo - b.info.setNo;
      }
      return a.firstSeenIdx - b.firstSeenIdx;
    })
    .map((entry) => entry.info);
}

/**
 * Normalizes a player object so setNo, setCode, origSrNo, origSetNo, origSetCode, and phase are populated.
 */
export function ensurePlayerSetMetadata<
  T extends {
    set?: string;
    setNo?: number;
    setCode?: string;
    origSrNo?: number;
    origSetNo?: number;
    origSetCode?: string;
    phase?: PlayerPoolPhase;
  }
>(
  player: T,
  fallbackSetNo?: number,
  fallbackSrNo?: number
): T & {
  setNo: number;
  setCode: string;
  origSrNo: number;
  origSetNo: number;
  origSetCode: string;
  phase: PlayerPoolPhase;
} {
  const resolved = resolveSetMetadata(
    player.setCode || player.set,
    player.setNo,
    fallbackSetNo,
    player.phase
  );
  const origSrNo = player.origSrNo ?? fallbackSrNo ?? fallbackSetNo ?? 1;
  const origSetNo = player.origSetNo ?? resolved.setNo;
  const origSetCode = player.origSetCode
    ? normalizeSetCode(player.origSetCode)
    : resolved.setCode;

  return {
    ...player,
    setNo: resolved.setNo,
    setCode: resolved.setCode,
    set: player.set || resolved.setCode,
    origSrNo,
    origSetNo,
    origSetCode,
    phase: resolved.phase || 'REGULAR',
  };
}

export const SHORTLIST_STORAGE_KEY = 'ipl_shortlisted_player_ids';

export function normalizeShortlistKey(name: string): string {
  return String(name || '').trim().toLowerCase();
}

export function readLocalShortlistKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map((v) => normalizeShortlistKey(String(v))).filter(Boolean));
  } catch {
    return new Set();
  }
}

export function writeLocalShortlistKeys(players: Array<{ name: string; isShortlisted?: boolean }>): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = players
      .filter((p) => !!p.isShortlisted)
      .map((p) => normalizeShortlistKey(p.name));
    localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(keys));
  } catch {}
}

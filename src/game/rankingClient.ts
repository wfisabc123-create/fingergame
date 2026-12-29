import type {
  AiLeaderboardEntry,
  LeaderboardPayload,
  LocalPvpStats,
  OverflowMode,
  PvpLeaderboardEntry,
  PvpMatchResult,
} from './types';

const LOCAL_LEADERBOARD_KEY = 'finger_clash_leaderboard_v2';
const USER_ID_KEY = 'finger_clash_user_id_v1';
const NICKNAME_KEY = 'finger_clash_nickname_v1';
const SKIN_ID_KEY = 'finger_clash_skin_id_v1';
const BEST_STREAK_KEY = 'finger_clash_best_streak_v1';
const LOCAL_PVP_STATS_KEY = 'finger_clash_pvp_stats_v1';

export function getOrCreateUserId(): string {
  try {
    const existing = localStorage.getItem(USER_ID_KEY);
    if (existing) return existing;
    const created = `fc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(USER_ID_KEY, created);
    return created;
  } catch {
    return `fc_${Date.now()}`;
  }
}

export function getSavedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string) {
  try {
    localStorage.setItem(NICKNAME_KEY, name.trim().slice(0, 12));
  } catch {
    // ignore
  }
}

export function getSavedSkinId(): string {
  try {
    return localStorage.getItem(SKIN_ID_KEY) || 'warm';
  } catch {
    return 'warm';
  }
}

export function saveSkinId(id: string) {
  try {
    localStorage.setItem(SKIN_ID_KEY, id);
  } catch {
    // ignore
  }
}

export function getLocalBestStreak(): number {
  try {
    const raw = localStorage.getItem(BEST_STREAK_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveLocalBestStreak(streak: number) {
  try {
    const current = getLocalBestStreak();
    if (streak > current) {
      localStorage.setItem(BEST_STREAK_KEY, String(streak));
    }
  } catch {
    // ignore
  }
}

export function calcWinRate(wins: number, losses: number): number {
  const decided = wins + losses;
  if (decided <= 0) return 0;
  return Math.round((wins / decided) * 1000) / 10;
}

export function getLocalPvpStats(): LocalPvpStats {
  try {
    const raw = localStorage.getItem(LOCAL_PVP_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPvpStats>;
      return {
        wins: Math.max(0, Number(parsed.wins) || 0),
        losses: Math.max(0, Number(parsed.losses) || 0),
        draws: Math.max(0, Number(parsed.draws) || 0),
        processedMatchIds: Array.isArray(parsed.processedMatchIds)
          ? parsed.processedMatchIds.slice(-120)
          : [],
      };
    }
  } catch {
    // ignore
  }
  return { wins: 0, losses: 0, draws: 0, processedMatchIds: [] };
}

function saveLocalPvpStats(stats: LocalPvpStats) {
  try {
    localStorage.setItem(
      LOCAL_PVP_STATS_KEY,
      JSON.stringify({
        ...stats,
        processedMatchIds: stats.processedMatchIds.slice(-120),
      })
    );
  } catch {
    // ignore
  }
}

function sortAiEntries(entries: AiLeaderboardEntry[]): AiLeaderboardEntry[] {
  return [...entries]
    .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed_') && e.maxStreak > 0)
    .sort((a, b) => {
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.updatedAt - b.updatedAt;
    });
}

function sortPvpEntries(entries: PvpLeaderboardEntry[]): PvpLeaderboardEntry[] {
  return [...entries]
    .filter(
      (e) =>
        e &&
        typeof e.id === 'string' &&
        !e.id.startsWith('seed_') &&
        (e.wins > 0 || e.losses > 0 || e.draws > 0)
    )
    .map((e) => ({
      ...e,
      winRate: calcWinRate(e.wins, e.losses),
    }))
    .sort((a, b) => {
      const aDecided = a.wins + a.losses;
      const bDecided = b.wins + b.losses;
      if ((bDecided > 0) !== (aDecided > 0)) return bDecided > 0 ? 1 : -1;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (a.losses !== b.losses) return a.losses - b.losses;
      if (b.draws !== a.draws) return b.draws - a.draws;
      return a.updatedAt - b.updatedAt;
    });
}

function loadLocalFallback(): LeaderboardPayload {
  try {
    const raw = localStorage.getItem(LOCAL_LEADERBOARD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LeaderboardPayload>;
      return {
        aiRankings: Array.isArray(parsed.aiRankings) ? sortAiEntries(parsed.aiRankings) : [],
        pvpRankings: Array.isArray(parsed.pvpRankings) ? sortPvpEntries(parsed.pvpRankings) : [],
      };
    }
  } catch {
    // ignore
  }
  return { aiRankings: [], pvpRankings: [] };
}

function saveLocalFallback(payload: LeaderboardPayload) {
  try {
    localStorage.setItem(
      LOCAL_LEADERBOARD_KEY,
      JSON.stringify({
        aiRankings: payload.aiRankings.slice(0, 100),
        pvpRankings: payload.pvpRankings.slice(0, 100),
      })
    );
  } catch {
    // ignore
  }
}

function formatTodayDate(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}. ${String(now.getDate()).padStart(2, '0')}.`;
}

export async function fetchLeaderboards(): Promise<LeaderboardPayload> {
  try {
    const res = await fetch(`/api/ranking?_t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        let payload: LeaderboardPayload = {
          aiRankings: Array.isArray(json.aiRankings) ? sortAiEntries(json.aiRankings) : [],
          pvpRankings: Array.isArray(json.pvpRankings) ? sortPvpEntries(json.pvpRankings) : [],
        };

        const myId = getOrCreateUserId();

        // Reconcile AI best streak between local and server so Home and Hall of Fame ALWAYS match!
        const localBest = getLocalBestStreak();
        const myServerAi = payload.aiRankings.find((e) => e.id === myId);
        const serverBest = myServerAi?.maxStreak || 0;

        if (serverBest > localBest) {
          saveLocalBestStreak(serverBest);
        } else if (localBest > serverBest) {
          // Local has an unsynced higher streak (e.g., from pre-Blob or transient network hiccup) -> sync to server!
          const estimatedRating = Math.max(myServerAi?.rating || 1000, 1000 + localBest * 95);
          const tier =
            localBest >= 10
              ? '손가락의 신'
              : localBest >= 7
              ? '그랜드마스터'
              : localBest >= 5
              ? '도사'
              : localBest >= 3
              ? '학교 짱'
              : '도전자';
          payload = await submitAiLeaderboardRecord({
            nickname: getSavedNickname() || myServerAi?.nickname || '손가락고수',
            maxStreak: localBest,
            rating: estimatedRating,
            bestTier: tier,
            skinId: getSavedSkinId() || myServerAi?.skinId || 'warm',
            overflowMode: myServerAi?.overflowMode || 'kill',
          });
        }

        saveLocalFallback(payload);

        // Sync own PvP stats from authoritative server if present
        const myServerPvp = payload.pvpRankings.find((e) => e.id === myId);
        if (myServerPvp) {
          const localStats = getLocalPvpStats();
          const serverTotal = myServerPvp.wins + myServerPvp.losses + myServerPvp.draws;
          const localTotal = localStats.wins + localStats.losses + localStats.draws;
          if (serverTotal >= localTotal) {
            saveLocalPvpStats({
              wins: myServerPvp.wins,
              losses: myServerPvp.losses,
              draws: myServerPvp.draws,
              processedMatchIds: localStats.processedMatchIds,
            });
          }
        }
        return payload;
      }
    }
  } catch {
    // Offline or local vite dev fallback
  }
  return loadLocalFallback();
}

export async function submitAiLeaderboardRecord(params: {
  nickname: string;
  maxStreak: number;
  rating: number;
  bestTier: string;
  skinId: string;
  overflowMode: OverflowMode;
}): Promise<LeaderboardPayload> {
  if (params.maxStreak <= 0) {
    return fetchLeaderboards();
  }

  saveLocalBestStreak(params.maxStreak);

  const entry: AiLeaderboardEntry = {
    id: getOrCreateUserId(),
    nickname: params.nickname.trim().slice(0, 12) || '손가락고수',
    maxStreak: params.maxStreak,
    rating: params.rating,
    bestTier: params.bestTier,
    skinId: params.skinId,
    overflowMode: params.overflowMode,
    date: formatTodayDate(),
    updatedAt: Date.now(),
  };

  // Optimistic local update
  const local = loadLocalFallback();
  const aiMap = new Map<string, AiLeaderboardEntry>();
  local.aiRankings.forEach((e) => aiMap.set(e.id, e));
  const existing = aiMap.get(entry.id);
  if (
    !existing ||
    entry.maxStreak > existing.maxStreak ||
    (entry.maxStreak === existing.maxStreak && entry.rating > existing.rating)
  ) {
    aiMap.set(entry.id, entry);
  } else {
    aiMap.set(entry.id, { ...existing, nickname: entry.nickname, skinId: entry.skinId });
  }
  const mergedLocal: LeaderboardPayload = {
    aiRankings: sortAiEntries(Array.from(aiMap.values())),
    pvpRankings: local.pvpRankings,
  };
  saveLocalFallback(mergedLocal);

  try {
    const res = await fetch('/api/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'ai', ...entry }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const payload: LeaderboardPayload = {
          aiRankings: Array.isArray(json.aiRankings) ? sortAiEntries(json.aiRankings) : [],
          pvpRankings: Array.isArray(json.pvpRankings) ? sortPvpEntries(json.pvpRankings) : [],
        };
        saveLocalFallback(payload);
        return payload;
      }
    }
  } catch {
    // Already saved locally
  }

  return mergedLocal;
}

export async function submitPvpMatchResult(params: {
  nickname: string;
  skinId: string;
  matchId: string;
  result: PvpMatchResult;
}): Promise<{ payload: LeaderboardPayload; stats: LocalPvpStats }> {
  const userId = getOrCreateUserId();
  const cleanNickname = params.nickname.trim().slice(0, 12) || '손가락고수';
  const dateStr = formatTodayDate();
  const localStats = getLocalPvpStats();

  // Client-side idempotency guard
  const alreadyRecorded = localStats.processedMatchIds.includes(params.matchId);
  let nextStats: LocalPvpStats = localStats;

  if (!alreadyRecorded) {
    nextStats = {
      wins: localStats.wins + (params.result === 'win' ? 1 : 0),
      losses: localStats.losses + (params.result === 'loss' ? 1 : 0),
      draws: localStats.draws + (params.result === 'draw' ? 1 : 0),
      processedMatchIds: [...localStats.processedMatchIds, params.matchId].slice(-120),
    };
    saveLocalPvpStats(nextStats);
  }

  // Optimistic local leaderboard merge
  const local = loadLocalFallback();
  const pvpMap = new Map<string, PvpLeaderboardEntry>();
  local.pvpRankings.forEach((e) => pvpMap.set(e.id, e));
  pvpMap.set(userId, {
    id: userId,
    nickname: cleanNickname,
    wins: nextStats.wins,
    losses: nextStats.losses,
    draws: nextStats.draws,
    winRate: calcWinRate(nextStats.wins, nextStats.losses),
    skinId: params.skinId,
    date: dateStr,
    updatedAt: Date.now(),
  });
  const mergedLocal: LeaderboardPayload = {
    aiRankings: local.aiRankings,
    pvpRankings: sortPvpEntries(Array.from(pvpMap.values())),
  };
  saveLocalFallback(mergedLocal);

  try {
    const res = await fetch('/api/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'pvp',
        id: userId,
        nickname: cleanNickname,
        skinId: params.skinId,
        matchId: params.matchId,
        result: params.result,
        date: dateStr,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) {
        const payload: LeaderboardPayload = {
          aiRankings: Array.isArray(json.aiRankings) ? sortAiEntries(json.aiRankings) : [],
          pvpRankings: Array.isArray(json.pvpRankings) ? sortPvpEntries(json.pvpRankings) : [],
        };
        saveLocalFallback(payload);

        if (json.myPvp) {
          const syncedStats: LocalPvpStats = {
            wins: Number(json.myPvp.wins) || nextStats.wins,
            losses: Number(json.myPvp.losses) || nextStats.losses,
            draws: Number(json.myPvp.draws) || nextStats.draws,
            processedMatchIds: nextStats.processedMatchIds,
          };
          saveLocalPvpStats(syncedStats);
          return { payload, stats: syncedStats };
        }
        return { payload, stats: nextStats };
      }
    }
  } catch {
    // Already persisted locally
  }

  return { payload: mergedLocal, stats: nextStats };
}

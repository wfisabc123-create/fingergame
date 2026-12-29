import type { VercelRequest, VercelResponse } from '@vercel/node';
import { del, list, put } from '@vercel/blob';

interface AiLeaderboardEntry {
  id: string;
  nickname: string;
  maxStreak: number;
  rating: number;
  bestTier: string;
  skinId: string;
  overflowMode: 'kill' | 'rollover';
  date: string;
  updatedAt: number;
}

interface StoredPvpEntry {
  id: string;
  nickname: string;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  skinId: string;
  date: string;
  updatedAt: number;
  processedMatchIds: string[];
}

interface PublicPvpEntry {
  id: string;
  nickname: string;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  skinId: string;
  date: string;
  updatedAt: number;
}

interface StoredRankings {
  aiRankings: AiLeaderboardEntry[];
  pvpRankings: StoredPvpEntry[];
}

// Use versioned immutable snapshots under a prefix so CDN caching NEVER serves stale overwrites!
const BLOB_PREFIX = 'finger-clash-rankings-v2';
const MAX_PROCESSED_MATCH_IDS = 120;

let memoryStore: StoredRankings = {
  aiRankings: [],
  pvpRankings: [],
};

function calcWinRate(wins: number, losses: number): number {
  const decided = wins + losses;
  if (decided <= 0) return 0;
  return Math.round((wins / decided) * 1000) / 10;
}

function sortAiRankings(entries: AiLeaderboardEntry[]): AiLeaderboardEntry[] {
  return [...entries]
    .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed_') && e.maxStreak > 0)
    .sort((a, b) => {
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.updatedAt - b.updatedAt;
    });
}

function sortPvpRankings(entries: StoredPvpEntry[]): StoredPvpEntry[] {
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
      processedMatchIds: Array.isArray(e.processedMatchIds)
        ? e.processedMatchIds.slice(-MAX_PROCESSED_MATCH_IDS)
        : [],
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

function toPublicPvp(entries: StoredPvpEntry[]): PublicPvpEntry[] {
  return entries.map(({ processedMatchIds: _ignore, ...rest }) => rest);
}

async function readStore(): Promise<{ store: StoredRankings; existingUrls: string[] }> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return {
      store: {
        aiRankings: sortAiRankings(memoryStore.aiRankings),
        pvpRankings: sortPvpRankings(memoryStore.pvpRankings),
      },
      existingUrls: [],
    };
  }

  try {
    const { blobs } = await list({
      prefix: BLOB_PREFIX,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    if (blobs.length > 0) {
      // Pick the newest snapshot by uploadedAt descending
      const sortedBlobs = [...blobs].sort(
        (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      );
      const newest = sortedBlobs[0];
      const res = await fetch(`${newest.url}?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const json = await res.json();
        const aiRankings = Array.isArray(json?.aiRankings)
          ? sortAiRankings(json.aiRankings)
          : Array.isArray(json?.rankings)
          ? sortAiRankings(json.rankings)
          : [];
        const pvpRankings = Array.isArray(json?.pvpRankings)
          ? sortPvpRankings(json.pvpRankings)
          : [];
        memoryStore = { aiRankings, pvpRankings };
        return { store: memoryStore, existingUrls: sortedBlobs.map((b) => b.url) };
      }
    }
  } catch (err) {
    console.warn('Blob read fallback:', err);
  }

  return {
    store: {
      aiRankings: sortAiRankings(memoryStore.aiRankings),
      pvpRankings: sortPvpRankings(memoryStore.pvpRankings),
    },
    existingUrls: [],
  };
}

async function writeStore(store: StoredRankings, oldUrls: string[]) {
  memoryStore = store;
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;

  try {
    const snapshotPath = `${BLOB_PREFIX}/snap-${Date.now()}.json`;
    const created = await put(snapshotPath, JSON.stringify(store), {
      access: 'public',
      addRandomSuffix: true,
      cacheControlMaxAge: 0,
      contentType: 'application/json',
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    // Clean up older snapshots so only the latest immutable file remains
    const toDelete = oldUrls.filter((u) => u && u !== created.url);
    if (toDelete.length > 0) {
      await del(toDelete, { token: process.env.BLOB_READ_WRITE_TOKEN }).catch(() => {});
    }
  } catch (err) {
    console.error('Blob write error:', err);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const { store } = await readStore();
    return res.status(200).json({
      success: true,
      aiRankings: store.aiRankings,
      pvpRankings: toPublicPvp(store.pvpRankings),
    });
  }

  if (req.method === 'POST') {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body.id !== 'string' || body.id.startsWith('seed_')) {
        return res.status(400).json({ success: false, error: 'Invalid user id' });
      }

      const category = body.category === 'pvp' ? 'pvp' : 'ai';
      const userId = body.id.slice(0, 64);
      const nickname =
        (typeof body.nickname === 'string' ? body.nickname : '손가락고수').trim().slice(0, 12) ||
        '손가락고수';
      const skinId = typeof body.skinId === 'string' ? body.skinId.slice(0, 24) : 'warm';
      const dateStr = typeof body.date === 'string' ? body.date.slice(0, 16) : '';

      const { store, existingUrls } = await readStore();

      if (category === 'ai') {
        if (typeof body.maxStreak !== 'number') {
          return res.status(400).json({ success: false, error: 'Invalid maxStreak' });
        }

        const maxStreak = Math.min(999, Math.max(1, Math.floor(body.maxStreak)));
        const rating = Math.min(999999, Math.max(1000, Math.floor(Number(body.rating) || 1000)));
        const bestTier =
          (typeof body.bestTier === 'string' ? body.bestTier : '도전자').trim().slice(0, 16) ||
          '도전자';
        const overflowMode = body.overflowMode === 'rollover' ? 'rollover' : 'kill';

        const incoming: AiLeaderboardEntry = {
          id: userId,
          nickname,
          maxStreak,
          rating,
          bestTier,
          skinId,
          overflowMode,
          date: dateStr,
          updatedAt: Date.now(),
        };

        const aiMap = new Map<string, AiLeaderboardEntry>();
        store.aiRankings.forEach((e) => aiMap.set(e.id, e));

        const existing = aiMap.get(userId);
        if (
          !existing ||
          incoming.maxStreak > existing.maxStreak ||
          (incoming.maxStreak === existing.maxStreak && incoming.rating > existing.rating)
        ) {
          aiMap.set(userId, incoming);
        } else {
          aiMap.set(userId, { ...existing, nickname, skinId });
        }

        const nextAi = sortAiRankings(Array.from(aiMap.values())).slice(0, 100);
        const nextStore: StoredRankings = {
          aiRankings: nextAi,
          pvpRankings: store.pvpRankings,
        };
        await writeStore(nextStore, existingUrls);

        return res.status(200).json({
          success: true,
          aiRankings: nextStore.aiRankings,
          pvpRankings: toPublicPvp(nextStore.pvpRankings),
        });
      }

      // --- Category: PvP (1v1 Online Win Rate) ---
      const result = body.result;
      const matchId = typeof body.matchId === 'string' ? body.matchId.trim().slice(0, 64) : '';
      if ((result !== 'win' && result !== 'loss' && result !== 'draw') || !matchId) {
        return res.status(400).json({ success: false, error: 'Invalid pvp payload' });
      }

      const pvpMap = new Map<string, StoredPvpEntry>();
      store.pvpRankings.forEach((e) => pvpMap.set(e.id, e));

      const existing = pvpMap.get(userId);
      let deduplicated = false;

      if (existing && existing.processedMatchIds.includes(matchId)) {
        deduplicated = true;
        if (existing.nickname !== nickname || existing.skinId !== skinId) {
          pvpMap.set(userId, { ...existing, nickname, skinId });
        }
      } else {
        const wins = (existing?.wins || 0) + (result === 'win' ? 1 : 0);
        const losses = (existing?.losses || 0) + (result === 'loss' ? 1 : 0);
        const draws = (existing?.draws || 0) + (result === 'draw' ? 1 : 0);
        const nextIds = [...(existing?.processedMatchIds || []), matchId].slice(
          -MAX_PROCESSED_MATCH_IDS
        );

        pvpMap.set(userId, {
          id: userId,
          nickname,
          wins,
          losses,
          draws,
          winRate: calcWinRate(wins, losses),
          skinId,
          date: dateStr,
          updatedAt: Date.now(),
          processedMatchIds: nextIds,
        });
      }

      const nextPvp = sortPvpRankings(Array.from(pvpMap.values())).slice(0, 100);
      const nextStore: StoredRankings = {
        aiRankings: store.aiRankings,
        pvpRankings: nextPvp,
      };
      await writeStore(nextStore, existingUrls);

      const myRecord = nextPvp.find((e) => e.id === userId);
      return res.status(200).json({
        success: true,
        deduplicated,
        myPvp: myRecord
          ? {
              wins: myRecord.wins,
              losses: myRecord.losses,
              draws: myRecord.draws,
              winRate: myRecord.winRate,
            }
          : null,
        aiRankings: nextStore.aiRankings,
        pvpRankings: toPublicPvp(nextStore.pvpRankings),
      });
    } catch (err) {
      console.error('Ranking POST error:', err);
      return res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
  }

  return res.status(405).json({ success: false, error: 'Method not allowed' });
}

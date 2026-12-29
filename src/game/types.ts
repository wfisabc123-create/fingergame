export type HandSide = 'left' | 'right';
export type TurnOwner = 'player' | 'opponent';
export type HandsPair = [number, number]; // [left, right], each 0..4
export type OverflowMode = 'kill' | 'rollover';
export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'master';
export type GameMode = 'ai_ranked' | 'ai_free' | 'online';
export type RankingCategory = 'ai' | 'pvp';
export type PvpMatchResult = 'win' | 'loss' | 'draw';

export interface GameRules {
  overflowMode: OverflowMode;
  allowRevive: boolean;
  turnTimerSeconds: 0 | 10 | 15;
}

export const DEFAULT_RULES: GameRules = {
  overflowMode: 'kill',
  allowRevive: true,
  turnTimerSeconds: 0,
};

export type GameAction =
  | {
      type: 'attack';
      from: HandSide;
      to: HandSide;
    }
  | {
      type: 'split';
      left: number;
      right: number;
    };

export interface ActionResolution {
  actor: TurnOwner;
  action: GameAction;
  prevPlayer: HandsPair;
  prevOpponent: HandsPair;
  nextPlayer: HandsPair;
  nextOpponent: HandsPair;
  addedAmount?: number;
  rawSum?: number;
  killedHand: boolean;
  rolledOver: boolean;
  revivedHand: boolean;
  winner: TurnOwner | 'draw' | null;
  narration: string;
}

export interface HandSkinProfile {
  id: string;
  name: string;
  subtitle: string;
  baseLight: string;
  baseMid: string;
  baseDark: string;
  palmShadow: string;
  creaseColor: string;
  outlineColor: string;
  nailBase: string;
  nailHighlight: string;
  cuffColor: string;
  cuffAccent: string;
  accentColor: string;
  accessory?: 'ring' | 'watch' | 'bandage' | 'cyber' | 'none';
}

export interface AIOpponentProfile {
  difficulty: AIDifficulty;
  name: string;
  title: string;
  skinId: string;
  minStreak: number;
  badgeColor: string;
  description: string;
}

export interface AiLeaderboardEntry {
  id: string;
  nickname: string;
  maxStreak: number;
  rating: number;
  bestTier: string;
  skinId: string;
  overflowMode: OverflowMode;
  date: string;
  updatedAt: number;
}

export interface PvpLeaderboardEntry {
  id: string;
  nickname: string;
  wins: number;
  losses: number;
  draws: number;
  winRate: number; // 0..100 with 1 decimal place
  skinId: string;
  date: string;
  updatedAt: number;
}

export interface LeaderboardPayload {
  aiRankings: AiLeaderboardEntry[];
  pvpRankings: PvpLeaderboardEntry[];
}

export interface LocalPvpStats {
  wins: number;
  losses: number;
  draws: number;
  processedMatchIds: string[];
}

export interface TurnLogItem {
  id: number;
  turn: number;
  actor: TurnOwner;
  narration: string;
  killedHand: boolean;
}

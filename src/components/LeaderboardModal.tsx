import React, { useEffect, useState } from 'react';
import {
  Bot,
  Crown,
  Flame,
  Medal,
  RefreshCw,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getSkinById } from '../game/skins';
import type {
  AiLeaderboardEntry,
  PvpLeaderboardEntry,
  RankingCategory,
} from '../game/types';

interface LeaderboardModalProps {
  open: boolean;
  initialTab?: RankingCategory;
  aiEntries: AiLeaderboardEntry[];
  pvpEntries: PvpLeaderboardEntry[];
  loading: boolean;
  currentUserId: string;
  onRefresh: () => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  initialTab = 'ai',
  aiEntries,
  pvpEntries,
  loading,
  currentUserId,
  onRefresh,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<RankingCategory>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const renderRankBadge = (rank: number) => (
    <div
      className={`w-8 h-8 rounded-xl flex items-center justify-center font-display text-lg shrink-0 ${
        rank === 1
          ? 'bg-amber-400 text-stone-950 shadow-glow-amber'
          : rank === 2
          ? 'bg-stone-300 text-stone-950'
          : rank === 3
          ? 'bg-amber-700 text-amber-100'
          : 'bg-stone-800 text-stone-400 text-sm font-sans font-black'
      }`}
    >
      {rank === 1 ? (
        <Crown className="w-4 h-4" />
      ) : rank <= 3 ? (
        <Medal className="w-4 h-4" />
      ) : (
        rank
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-3xl border border-stone-700 bg-[#1a1715] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800 bg-gradient-to-r from-amber-500/20 to-emerald-600/15">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl text-amber-300 leading-none">
                손가락 명예의 전당
              </h2>
              <p className="text-[11px] text-stone-400 mt-1">
                AI 최다연승 · 개인대전 승률 2개 분야 공식 랭킹
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300"
              title="새로고침"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-2 gap-2 p-3 border-b border-stone-800 bg-stone-950/60">
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-black transition-all ${
              activeTab === 'ai'
                ? 'bg-amber-400/20 border-amber-400 text-amber-300 shadow-sm'
                : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>AI 최다연승</span>
            <span className="px-1.5 py-0.5 rounded-md bg-black/35 text-[10px]">
              {aiEntries.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pvp')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-black transition-all ${
              activeTab === 'pvp'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm'
                : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>개인대전 승률</span>
            <span className="px-1.5 py-0.5 rounded-md bg-black/35 text-[10px]">
              {pvpEntries.length}
            </span>
          </button>
        </div>

        {/* Ranking List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {activeTab === 'ai' ? (
            aiEntries.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <Flame className="w-10 h-10 text-stone-600 mx-auto" />
                <div className="text-sm font-bold text-stone-300">
                  아직 AI 연승 기록이 없습니다!
                </div>
                <p className="text-xs text-stone-500">
                  AI 연승 챌린지에서 첫 승리를 거두고 1위에 이름을 올려보세요.
                </p>
              </div>
            ) : (
              aiEntries.map((item, idx) => {
                const rank = idx + 1;
                const isMe = item.id === currentUserId;
                const skin = getSkinById(item.skinId);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                      isMe
                        ? 'bg-amber-400/15 border-amber-400/60'
                        : rank <= 3
                        ? 'bg-stone-900/90 border-stone-700/80'
                        : 'bg-stone-900/50 border-stone-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {renderRankBadge(rank)}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                            style={{ background: skin.baseMid }}
                            title={skin.name}
                          />
                          <span className="font-black text-sm text-stone-100 truncate">
                            {item.nickname}
                          </span>
                          {isMe && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 text-[10px] font-black">
                              ME
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-0.5">
                          <span className="text-amber-300/90 font-bold">{item.bestTier}</span>
                          <span>·</span>
                          <span>
                            {item.overflowMode === 'rollover' ? '롤오버 룰' : '5이상 아웃'}
                          </span>
                          {item.date && (
                            <>
                              <span>·</span>
                              <span>{item.date}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 font-display text-xl text-amber-300 leading-none">
                        <Flame className="w-4 h-4 text-orange-400" />
                        <span>{item.maxStreak}연승</span>
                      </div>
                      <div className="text-[11px] font-bold text-stone-400 mt-0.5">
                        {item.rating.toLocaleString()} RP
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : pvpEntries.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Swords className="w-10 h-10 text-stone-600 mx-auto" />
              <div className="text-sm font-bold text-stone-300">
                아직 개인대전 전적이 없습니다!
              </div>
              <p className="text-xs text-stone-500">
                친구 1:1 온라인 대전을 플레이하면 승률과 몇 승 몇 패 기록이 자동 집계됩니다.
              </p>
            </div>
          ) : (
            pvpEntries.map((item, idx) => {
              const rank = idx + 1;
              const isMe = item.id === currentUserId;
              const skin = getSkinById(item.skinId);
              const decided = item.wins + item.losses;
              const recordText =
                item.draws > 0
                  ? `${item.wins}승 ${item.losses}패 ${item.draws}무`
                  : `${item.wins}승 ${item.losses}패`;

              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                    isMe
                      ? 'bg-emerald-500/15 border-emerald-400/60'
                      : rank <= 3
                      ? 'bg-stone-900/90 border-stone-700/80'
                      : 'bg-stone-900/50 border-stone-800/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {renderRankBadge(rank)}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                          style={{ background: skin.baseMid }}
                          title={skin.name}
                        />
                        <span className="font-black text-sm text-stone-100 truncate">
                          {item.nickname}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-stone-950 text-[10px] font-black">
                            ME
                          </span>
                        )}
                      </div>

                      {/* Win rate visual bar + date */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="h-1.5 flex-1 max-w-[110px] rounded-full bg-stone-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.winRate >= 60
                                ? 'bg-emerald-400'
                                : item.winRate >= 40
                                ? 'bg-amber-400'
                                : 'bg-rose-400'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, item.winRate))}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-stone-300">
                          {recordText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`font-display text-2xl leading-none ${
                        decided === 0
                          ? 'text-stone-400'
                          : item.winRate >= 60
                          ? 'text-emerald-300'
                          : item.winRate >= 40
                          ? 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {decided > 0 ? `${item.winRate.toFixed(1)}%` : '-'}
                    </div>
                    <div className="text-[11px] font-bold text-stone-400 mt-0.5">
                      총 {item.wins + item.losses + item.draws}전
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Rule Note */}
        <div className="px-4 py-2.5 border-t border-stone-800 bg-stone-950/70 text-[11px] text-stone-400 text-center">
          {activeTab === 'ai'
            ? 'AI 랭킹 기준: 최다 연승 → 레이팅(RP) 순 · 영구 글로벌 저장'
            : '개인대전 랭킹 기준: 승률(%) → 다승 → 적은 패배 순 · 경기 ID로 중복 카운팅 방지'}
        </div>
      </div>
    </div>
  );
};

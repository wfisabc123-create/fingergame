import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Crown,
  Flame,
  Hand,
  RefreshCw,
  Settings2,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OnlineLobby } from './components/OnlineLobby';
import { RulesModal } from './components/RulesModal';
import { SkinSelector } from './components/SkinSelector';
import {
  TableArena,
  type AttackAnimationState,
  type SplitAnimationState,
} from './components/TableArena';
import {
  chooseAIMove,
  encodeStateKey,
  getValidActions,
  isActionValid,
  resolveAction,
} from './game/engine';
import {
  OnlineRoomManager,
  type OnlineMessage,
  type OnlineRole,
  type OnlineStatus,
} from './game/online';
import {
  calcWinRate,
  fetchLeaderboards,
  getLocalBestStreak,
  getLocalPvpStats,
  getOrCreateUserId,
  getSavedNickname,
  getSavedSkinId,
  saveNickname,
  saveSkinId,
  submitAiLeaderboardRecord,
  submitPvpMatchResult,
} from './game/rankingClient';
import {
  AI_OPPONENTS,
  getRankedOpponentForStreak,
  getSkinById,
  getTierNameFromStreak,
} from './game/skins';
import { soundEngine } from './game/sound';
import {
  DEFAULT_RULES,
  type ActionResolution,
  type AIDifficulty,
  type AiLeaderboardEntry,
  type GameAction,
  type GameMode,
  type GameRules,
  type HandSide,
  type HandsPair,
  type LocalPvpStats,
  type PvpLeaderboardEntry,
  type PvpMatchResult,
  type RankingCategory,
  type TurnLogItem,
  type TurnOwner,
} from './game/types';

type Screen = 'lobby' | 'online_lobby' | 'battle';

const EMOTES = ['👏', '🔥', '😱', '🤔', '😈', '🤝'];

function flipSide(side: HandSide): HandSide {
  return side === 'left' ? 'right' : 'left';
}

function mirrorActionForRemote(action: GameAction): GameAction {
  if (action.type === 'attack') {
    return {
      type: 'attack',
      from: flipSide(action.from),
      to: flipSide(action.to),
    };
  }
  return {
    type: 'split',
    left: action.right,
    right: action.left,
  };
}

function generateMatchId(roomCode: string, matchNum: number): string {
  return `m_${roomCode || '0000'}_${matchNum}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export default function App() {
  // --- Navigation & Profile ---
  const [screen, setScreen] = useState<Screen>('lobby');
  const [gameMode, setGameMode] = useState<GameMode>('ai_ranked');
  const [nickname, setNickname] = useState<string>(() => getSavedNickname() || '');
  const [skinId, setSkinId] = useState<string>(() => getSavedSkinId());
  const [muted, setMuted] = useState(false);

  // --- Modals & 2-Category Leaderboards ---
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<RankingCategory>('ai');
  const [aiRankings, setAiRankings] = useState<AiLeaderboardEntry[]>([]);
  const [pvpRankings, setPvpRankings] = useState<PvpLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [pvpStats, setPvpStats] = useState<LocalPvpStats>(() => getLocalPvpStats());
  const currentUserId = useMemo(() => getOrCreateUserId(), []);

  // --- Game Settings & AI ---
  const [rules, setRules] = useState<GameRules>(DEFAULT_RULES);
  const [freeDifficulty, setFreeDifficulty] = useState<AIDifficulty>('normal');
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => getLocalBestStreak());
  const [sessionRating, setSessionRating] = useState(1000);
  const [lastRecordUpdated, setLastRecordUpdated] = useState(false);

  // --- Core Battle State ---
  const [playerHands, setPlayerHands] = useState<HandsPair>([1, 1]);
  const [opponentHands, setOpponentHands] = useState<HandsPair>([1, 1]);
  const [turn, setTurn] = useState<TurnOwner>('player');
  const [turnCount, setTurnCount] = useState(1);
  const [winner, setWinner] = useState<TurnOwner | 'draw' | null>(null);
  const [lastResolution, setLastResolution] = useState<ActionResolution | null>(null);
  const [turnLogs, setTurnLogs] = useState<TurnLogItem[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [attackAnim, setAttackAnim] = useState<AttackAnimationState | null>(null);
  const [splitAnim, setSplitAnim] = useState<SplitAnimationState | null>(null);
  const [opponentThinking, setOpponentThinking] = useState(false);
  const [timerLeft, setTimerLeft] = useState<number | null>(null);

  // --- Emotes & Hints ---
  const [playerEmote, setPlayerEmote] = useState<string | null>(null);
  const [opponentEmote, setOpponentEmote] = useState<string | null>(null);
  const [opponentSelectedHint, setOpponentSelectedHint] = useState<HandSide | null>(null);

  // --- Online P2P State ---
  const [onlineStatus, setOnlineStatus] = useState<OnlineStatus>('idle');
  const [onlineMessage, setOnlineMessage] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [brokerIndex, setBrokerIndex] = useState(0);
  const [initialInviteCode, setInitialInviteCode] = useState('');
  const [onlineRole, setOnlineRole] = useState<OnlineRole>('host');
  const [opponentNameOnline, setOpponentNameOnline] = useState('친구 상대');
  const [opponentSkinOnline, setOpponentSkinOnline] = useState('fair');
  const [onlineScore, setOnlineScore] = useState<{ me: number; opp: number }>({ me: 0, opp: 0 });
  const [onlineMatchNum, setOnlineMatchNum] = useState(1);
  const [myRematchReady, setMyRematchReady] = useState(false);
  const [oppRematchReady, setOppRematchReady] = useState(false);
  const [peerDisconnectedNotice, setPeerDisconnectedNotice] = useState(false);

  // Refs for fresh closures in async timers / MQTT callbacks
  const onlineRef = useRef<OnlineRoomManager | null>(null);
  const currentMatchIdRef = useRef<string>('');
  const recordedMatchIdsRef = useRef<Set<string>>(new Set());
  const stateHistoryRef = useRef<Map<string, number>>(new Map());
  const measureAttackVectorRef = useRef<
    ((actor: TurnOwner, from: HandSide, to: HandSide) => { dx: number; dy: number }) | null
  >(null);
  const animTimersRef = useRef<number[]>([]);
  const aiTimerRef = useRef<number | null>(null);

  const playerHandsRef = useRef(playerHands);
  const opponentHandsRef = useRef(opponentHands);
  const turnRef = useRef(turn);
  const turnCountRef = useRef(turnCount);
  const rulesRef = useRef(rules);
  const gameModeRef = useRef(gameMode);
  const winnerRef = useRef(winner);
  const nicknameRef = useRef(nickname);
  const skinIdRef = useRef(skinId);
  const onlineRoleRef = useRef(onlineRole);
  const onlineMatchNumRef = useRef(onlineMatchNum);
  const myRematchReadyRef = useRef(myRematchReady);
  const oppRematchReadyRef = useRef(oppRematchReady);
  const currentStreakRef = useRef(currentStreak);
  const sessionRatingRef = useRef(sessionRating);

  playerHandsRef.current = playerHands;
  opponentHandsRef.current = opponentHands;
  turnRef.current = turn;
  turnCountRef.current = turnCount;
  rulesRef.current = rules;
  gameModeRef.current = gameMode;
  winnerRef.current = winner;
  nicknameRef.current = nickname;
  skinIdRef.current = skinId;
  onlineRoleRef.current = onlineRole;
  onlineMatchNumRef.current = onlineMatchNum;
  myRematchReadyRef.current = myRematchReady;
  oppRematchReadyRef.current = oppRematchReady;
  currentStreakRef.current = currentStreak;
  sessionRatingRef.current = sessionRating;

  const displayNickname = nickname.trim() || '손가락고수';

  const activeAIProfile = useMemo(() => {
    if (gameMode === 'ai_ranked') {
      return getRankedOpponentForStreak(currentStreak);
    }
    return AI_OPPONENTS[freeDifficulty];
  }, [gameMode, currentStreak, freeDifficulty]);

  const opponentDisplayName =
    gameMode === 'online' ? opponentNameOnline : activeAIProfile.name;

  const opponentSubtitle =
    gameMode === 'online'
      ? `온라인 #${roomCode}`
      : activeAIProfile.title;

  const playerSkin = useMemo(() => getSkinById(skinId), [skinId]);
  const opponentSkin = useMemo(
    () => getSkinById(gameMode === 'online' ? opponentSkinOnline : activeAIProfile.skinId),
    [gameMode, opponentSkinOnline, activeAIProfile.skinId]
  );

  // --- Helpers ---
  const clearAllTimers = useCallback(() => {
    animTimersRef.current.forEach((id) => window.clearTimeout(id));
    animTimersRef.current = [];
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const data = await fetchLeaderboards();
      setAiRankings(data.aiRankings);
      setPvpRankings(data.pvpRankings);
      const myServerAi = data.aiRankings.find((e) => e.id === currentUserId);
      setBestStreak(Math.max(getLocalBestStreak(), myServerAi?.maxStreak || 0));
      setPvpStats(getLocalPvpStats());
    } finally {
      setLeaderboardLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    refreshLeaderboard();
  }, [refreshLeaderboard]);

  const resetBoardForMatch = useCallback(
    (firstTurn: TurnOwner, activeRules: GameRules) => {
      clearAllTimers();
      setPlayerHands([1, 1]);
      setOpponentHands([1, 1]);
      setTurn(firstTurn);
      setTurnCount(1);
      setWinner(null);
      setLastResolution(null);
      setTurnLogs([]);
      setIsAnimating(false);
      setAttackAnim(null);
      setSplitAnim(null);
      setOpponentThinking(false);
      setOpponentSelectedHint(null);
      setLastRecordUpdated(false);
      setMyRematchReady(false);
      setOppRematchReady(false);
      setTimerLeft(activeRules.turnTimerSeconds > 0 ? activeRules.turnTimerSeconds : null);

      const map = new Map<string, number>();
      map.set(encodeStateKey([1, 1], [1, 1], firstTurn), 1);
      stateHistoryRef.current = map;
    },
    [clearAllTimers]
  );

  const triggerVictoryEffects = useCallback(() => {
    soundEngine.playVictory();
    try {
      confetti({
        particleCount: 75,
        spread: 70,
        origin: { y: 0.62 },
        colors: ['#fbbf24', '#34d399', '#f97316', '#fde68a'],
      });
    } catch {
      // ignore
    }
  }, []);

  // --- Core Action Execution with Physical Animations ---
  const performAction = useCallback(
    (
      actor: TurnOwner,
      action: GameAction,
      providedVector?: { dx: number; dy: number },
      broadcastToPeer = false
    ) => {
      if (winnerRef.current) return;

      const curPlayer = playerHandsRef.current;
      const curOpponent = opponentHandsRef.current;
      const activeRules = rulesRef.current;

      const actorPair = actor === 'player' ? curPlayer : curOpponent;
      const targetPair = actor === 'player' ? curOpponent : curPlayer;
      if (!isActionValid(actorPair, targetPair, action, activeRules)) {
        return;
      }

      if (broadcastToPeer && gameModeRef.current === 'online' && onlineRef.current?.isConnected()) {
        onlineRef.current.send({
          type: 'ACTION',
          turnIndex: turnCountRef.current,
          action,
        });
      }

      const oppNameNow =
        gameModeRef.current === 'online' ? opponentNameOnline : activeAIProfile.name;
      const actorName =
        actor === 'player' ? nicknameRef.current.trim() || '나' : oppNameNow;
      const targetName =
        actor === 'player' ? oppNameNow : nicknameRef.current.trim() || '나';

      const resolution = resolveAction(
        curPlayer,
        curOpponent,
        actor,
        action,
        activeRules,
        actorName,
        targetName
      );

      setIsAnimating(true);
      setOpponentThinking(false);
      setOpponentSelectedHint(null);

      const finalizeTurn = () => {
        const nextTurn: TurnOwner = actor === 'player' ? 'opponent' : 'player';
        const nextTurnNum = turnCountRef.current + 1;

        setTurnLogs((prev) => [
          {
            id: Date.now() + Math.random(),
            turn: turnCountRef.current,
            actor,
            narration: resolution.narration,
            killedHand: resolution.killedHand,
          },
          ...prev.slice(0, 14),
        ]);

        let finalWinner: TurnOwner | 'draw' | null = resolution.winner;

        if (!finalWinner) {
          const key = encodeStateKey(resolution.nextPlayer, resolution.nextOpponent, nextTurn);
          const count = (stateHistoryRef.current.get(key) || 0) + 1;
          stateHistoryRef.current.set(key, count);
          if (count >= 4 || nextTurnNum > 60) {
            finalWinner = 'draw';
          }
        }

        if (finalWinner) {
          setWinner(finalWinner);
          setIsAnimating(false);
          setTimerLeft(null);

          if (gameModeRef.current === 'online') {
            const pvpResult: PvpMatchResult =
              finalWinner === 'player' ? 'win' : finalWinner === 'opponent' ? 'loss' : 'draw';

            if (finalWinner === 'player') {
              triggerVictoryEffects();
              setOnlineScore((s) => ({ ...s, me: s.me + 1 }));
            } else if (finalWinner === 'opponent') {
              soundEngine.playDefeat();
              setOnlineScore((s) => ({ ...s, opp: s.opp + 1 }));
            } else {
              soundEngine.playSplitShuffle(false);
            }

            const matchId = currentMatchIdRef.current;
            if (matchId && !recordedMatchIdsRef.current.has(matchId)) {
              recordedMatchIdsRef.current.add(matchId);
              setLastRecordUpdated(true);
              submitPvpMatchResult({
                nickname: nicknameRef.current.trim() || '손가락고수',
                skinId: skinIdRef.current,
                matchId,
                result: pvpResult,
              }).then(({ payload, stats }) => {
                setAiRankings(payload.aiRankings);
                setPvpRankings(payload.pvpRankings);
                setPvpStats(stats);
              });
            }
          } else if (finalWinner === 'player') {
            triggerVictoryEffects();
            if (gameModeRef.current === 'ai_ranked') {
              const nextStreak = currentStreakRef.current + 1;
              const diffBonus =
                nextStreak >= 7 ? 160 : nextStreak >= 4 ? 120 : nextStreak >= 2 ? 90 : 65;
              const nextRating =
                sessionRatingRef.current + diffBonus + Math.max(0, 30 - turnCountRef.current);
              setCurrentStreak(nextStreak);
              setSessionRating(nextRating);
              setBestStreak((prev) => Math.max(prev, nextStreak));
              setLastRecordUpdated(true);
              submitAiLeaderboardRecord({
                nickname: nicknameRef.current.trim() || '손가락고수',
                maxStreak: nextStreak,
                rating: nextRating,
                bestTier: getTierNameFromStreak(nextStreak),
                skinId: skinIdRef.current,
                overflowMode: activeRules.overflowMode,
              }).then((payload) => {
                setAiRankings(payload.aiRankings);
                setPvpRankings(payload.pvpRankings);
                const myServerAi = payload.aiRankings.find((e) => e.id === currentUserId);
                if (myServerAi) {
                  setBestStreak((prev) => Math.max(prev, myServerAi.maxStreak));
                }
              });
            }
          } else if (finalWinner === 'opponent') {
            soundEngine.playDefeat();
            if (gameModeRef.current === 'ai_ranked') {
              setCurrentStreak(0);
              setSessionRating(1000);
            }
          } else {
            soundEngine.playSplitShuffle(false);
          }
          return;
        }

        setTurn(nextTurn);
        setTurnCount(nextTurnNum);
        setTimerLeft(activeRules.turnTimerSeconds > 0 ? activeRules.turnTimerSeconds : null);
        setIsAnimating(false);
      };

      if (action.type === 'attack') {
        const vec =
          providedVector ||
          measureAttackVectorRef.current?.(actor, action.from, action.to) || {
            dx: 0,
            dy: actor === 'player' ? -150 : 150,
          };

        setAttackAnim({
          actor,
          from: action.from,
          to: action.to,
          dx: vec.dx,
          dy: vec.dy,
          phase: 'lunge',
          killedHand: resolution.killedHand,
          rolledOver: resolution.rolledOver,
          addedAmount: resolution.addedAmount || 1,
          rawSum: resolution.rawSum || 0,
        });

        const t1 = window.setTimeout(() => {
          setPlayerHands(resolution.nextPlayer);
          setOpponentHands(resolution.nextOpponent);
          setLastResolution(resolution);
          setAttackAnim((prev) => (prev ? { ...prev, phase: 'impact' } : null));

          if (resolution.killedHand) {
            soundEngine.playHandOut();
          } else {
            soundEngine.playFingerTap(resolution.addedAmount || 1);
          }
        }, 165);

        const t2 = window.setTimeout(() => {
          setAttackAnim((prev) => (prev ? { ...prev, phase: 'return' } : null));
        }, 430);

        const t3 = window.setTimeout(() => {
          setAttackAnim(null);
          finalizeTurn();
        }, 670);

        animTimersRef.current.push(t1, t2, t3);
      } else {
        soundEngine.playSplitShuffle(resolution.revivedHand);
        setSplitAnim({ actor, revived: resolution.revivedHand });

        const t1 = window.setTimeout(() => {
          setPlayerHands(resolution.nextPlayer);
          setOpponentHands(resolution.nextOpponent);
          setLastResolution(resolution);
        }, 190);

        const t2 = window.setTimeout(() => {
          setSplitAnim(null);
          finalizeTurn();
        }, 440);

        animTimersRef.current.push(t1, t2);
      }
    },
    [activeAIProfile.name, currentUserId, opponentNameOnline, triggerVictoryEffects]
  );

  // --- AI Turn Effect ---
  useEffect(() => {
    if (
      screen !== 'battle' ||
      gameMode === 'online' ||
      turn !== 'opponent' ||
      winner !== null ||
      isAnimating
    ) {
      return;
    }

    setOpponentThinking(true);
    const delay = 520 + Math.floor(Math.random() * 380);

    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const diff =
        gameMode === 'ai_ranked'
          ? getRankedOpponentForStreak(currentStreak).difficulty
          : freeDifficulty;
      const aiMove = chooseAIMove(
        playerHandsRef.current,
        opponentHandsRef.current,
        diff,
        rulesRef.current,
        stateHistoryRef.current
      );
      performAction('opponent', aiMove, undefined, false);
    }, delay);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [screen, gameMode, turn, winner, isAnimating, currentStreak, freeDifficulty, performAction]);

  // --- Turn Timer Countdown ---
  useEffect(() => {
    if (
      screen !== 'battle' ||
      rules.turnTimerSeconds <= 0 ||
      winner !== null ||
      isAnimating ||
      timerLeft === null
    ) {
      return;
    }

    if (timerLeft <= 0) {
      if (turn === 'player') {
        const actions = getValidActions(playerHandsRef.current, opponentHandsRef.current, rulesRef.current);
        if (actions.length > 0) {
          const autoMove = actions[Math.floor(Math.random() * actions.length)];
          performAction('player', autoMove, undefined, gameMode === 'online');
        }
      }
      return;
    }

    const id = window.setTimeout(() => {
      if (timerLeft <= 4 && turn === 'player') {
        soundEngine.playTick(true);
      }
      setTimerLeft((t) => (t !== null ? Math.max(0, t - 1) : null));
    }, 1000);

    return () => window.clearTimeout(id);
  }, [screen, rules.turnTimerSeconds, winner, isAnimating, timerLeft, turn, gameMode, performAction]);

  // --- Online Room Manager Setup ---
  const destroyOnlineManager = useCallback(() => {
    if (onlineRef.current) {
      onlineRef.current.destroy();
      onlineRef.current = null;
    }
    setOnlineStatus('idle');
    setOnlineMessage('');
    setRoomCode('');
    setPeerDisconnectedNotice(false);
  }, []);

  const handleOnlineMessage = useCallback(
    (msg: OnlineMessage) => {
      if (msg.type === 'HELLO') {
        setOpponentNameOnline(msg.nickname || '친구 상대');
        setOpponentSkinOnline(msg.skinId || 'fair');
        if (onlineRoleRef.current === 'guest') {
          setRules(msg.rules);
        }
        return;
      }

      if (msg.type === 'START_MATCH') {
        currentMatchIdRef.current = msg.matchId;
        setRules(msg.rules);
        setOnlineMatchNum(msg.matchNumber);
        setPeerDisconnectedNotice(false);
        const myFirst = msg.firstTurn === onlineRoleRef.current ? 'player' : 'opponent';
        setGameMode('online');
        setScreen('battle');
        resetBoardForMatch(myFirst, msg.rules);
        return;
      }

      if (msg.type === 'ACTION') {
        if (turnRef.current !== 'opponent' || winnerRef.current) return;
        const mirrored = mirrorActionForRemote(msg.action);
        performAction('opponent', mirrored, undefined, false);
        return;
      }

      if (msg.type === 'SELECT_HINT') {
        setOpponentSelectedHint(msg.hand ? flipSide(msg.hand) : null);
        return;
      }

      if (msg.type === 'EMOTE') {
        setOpponentEmote(msg.text);
        soundEngine.playPickup();
        window.setTimeout(() => setOpponentEmote(null), 2200);
        return;
      }

      if (msg.type === 'REMATCH_REQUEST') {
        setOppRematchReady(true);
        if (onlineRoleRef.current === 'host' && myRematchReadyRef.current) {
          const nextNum = onlineMatchNumRef.current + 1;
          const nextFirst: OnlineRole = nextNum % 2 === 1 ? 'host' : 'guest';
          const nextMatchId = generateMatchId(onlineRef.current?.getRoomCode() || '0000', nextNum);
          currentMatchIdRef.current = nextMatchId;
          onlineRef.current?.send({
            type: 'START_MATCH',
            matchId: nextMatchId,
            firstTurn: nextFirst,
            rules: rulesRef.current,
            matchNumber: nextNum,
          });
          setOnlineMatchNum(nextNum);
          resetBoardForMatch(nextFirst === 'host' ? 'player' : 'opponent', rulesRef.current);
        }
      }
    },
    [performAction, resetBoardForMatch]
  );

  const ensureOnlineManager = useCallback(() => {
    if (onlineRef.current) {
      onlineRef.current.destroy();
      onlineRef.current = null;
    }

    const mgr = new OnlineRoomManager({
      onStatusChange: (status, message) => {
        setOnlineStatus(status);
        setOnlineMessage(message || '');
        setRoomCode(mgr.getRoomCode());
        setBrokerIndex(mgr.getBrokerIndex());
        setOnlineRole(mgr.getRole());

        if (status === 'connected') {
          setPeerDisconnectedNotice(false);
          setOnlineScore({ me: 0, opp: 0 });
          setOnlineMatchNum(1);

          mgr.send({
            type: 'HELLO',
            nickname: nicknameRef.current.trim() || '손가락고수',
            skinId: skinIdRef.current,
            rules: rulesRef.current,
          });

          if (mgr.getRole() === 'host') {
            window.setTimeout(() => {
              const firstTurn: OnlineRole = Math.random() < 0.5 ? 'host' : 'guest';
              const matchId = generateMatchId(mgr.getRoomCode(), 1);
              currentMatchIdRef.current = matchId;
              mgr.send({
                type: 'START_MATCH',
                matchId,
                firstTurn,
                rules: rulesRef.current,
                matchNumber: 1,
              });
              setGameMode('online');
              setScreen('battle');
              resetBoardForMatch(firstTurn === 'host' ? 'player' : 'opponent', rulesRef.current);
            }, 650);
          }
        }
      },
      onMessage: handleOnlineMessage,
      onPeerDisconnect: () => {
        setPeerDisconnectedNotice(true);
      },
    });

    onlineRef.current = mgr;
    return mgr;
  }, [handleOnlineMessage, resetBoardForMatch]);

  // Auto-join via invite URL ?room=1234
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room');
    const brokerParam = params.get('b');
    if (inviteRoom && /^\d{4}$/.test(inviteRoom)) {
      setInitialInviteCode(inviteRoom);
      setScreen('online_lobby');
      const mgr = ensureOnlineManager();
      mgr.joinRoom(inviteRoom, brokerParam ? parseInt(brokerParam, 10) : undefined);
      // Clean URL without reload
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // ignore
      }
    }
    return () => {
      onlineRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- User Actions ---
  const handleStartAIRanked = () => {
    soundEngine.unlock();
    soundEngine.playPickup();
    destroyOnlineManager();
    setGameMode('ai_ranked');
    setCurrentStreak(0);
    setSessionRating(1000);
    setScreen('battle');
    resetBoardForMatch('player', rules);
  };

  const handleStartAIFree = () => {
    soundEngine.unlock();
    soundEngine.playPickup();
    destroyOnlineManager();
    setGameMode('ai_free');
    setScreen('battle');
    resetBoardForMatch('player', rules);
  };

  const handleOpenOnlineLobby = () => {
    soundEngine.unlock();
    soundEngine.playPickup();
    setInitialInviteCode('');
    setScreen('online_lobby');
  };

  const handleCreateRoom = () => {
    soundEngine.unlock();
    const mgr = ensureOnlineManager();
    mgr.createRoom();
  };

  const handleJoinRoom = (code: string) => {
    soundEngine.unlock();
    const mgr = ensureOnlineManager();
    mgr.joinRoom(code);
  };

  const handleBackToLobby = () => {
    clearAllTimers();
    destroyOnlineManager();
    setScreen('lobby');
  };

  const handlePlayerExecuteAction = useCallback(
    (action: GameAction, vector?: { dx: number; dy: number }) => {
      if (turnRef.current !== 'player' || winnerRef.current || isAnimating) return;
      performAction('player', action, vector, gameModeRef.current === 'online');
    },
    [isAnimating, performAction]
  );

  const handleSelectHandHint = useCallback((hand: HandSide | null) => {
    if (gameModeRef.current === 'online' && onlineRef.current?.isConnected()) {
      onlineRef.current.send({ type: 'SELECT_HINT', hand });
    }
  }, []);

  const handleSendEmote = (emoji: string) => {
    soundEngine.playPickup();
    setPlayerEmote(emoji);
    window.setTimeout(() => setPlayerEmote(null), 2200);
    if (gameMode === 'online' && onlineRef.current?.isConnected()) {
      onlineRef.current.send({ type: 'EMOTE', text: emoji });
    }
  };

  const handleRematch = () => {
    soundEngine.playPickup();
    if (gameMode === 'online') {
      if (!onlineRef.current?.isConnected()) {
        handleBackToLobby();
        return;
      }
      setMyRematchReady(true);
      onlineRef.current.send({ type: 'REMATCH_REQUEST' });

      if (onlineRole === 'host' && oppRematchReadyRef.current) {
        const nextNum = onlineMatchNum + 1;
        const nextFirst: OnlineRole = nextNum % 2 === 1 ? 'host' : 'guest';
        const nextMatchId = generateMatchId(onlineRef.current.getRoomCode(), nextNum);
        currentMatchIdRef.current = nextMatchId;
        onlineRef.current.send({
          type: 'START_MATCH',
          matchId: nextMatchId,
          firstTurn: nextFirst,
          rules,
          matchNumber: nextNum,
        });
        setOnlineMatchNum(nextNum);
        resetBoardForMatch(nextFirst === 'host' ? 'player' : 'opponent', rules);
      }
      return;
    }

    // AI match continuation
    const nextFirst: TurnOwner = winner === 'player' && gameMode === 'ai_ranked' ? 'player' : 'player';
    resetBoardForMatch(nextFirst, rules);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <div className="min-h-screen bg-lounge-pattern text-stone-100 flex flex-col">
      {/* ================= TOP NAV BAR ================= */}
      <header className="sticky top-0 z-40 border-b border-stone-800/80 bg-[#12100e]/85 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {screen !== 'lobby' ? (
              <button
                type="button"
                onClick={handleBackToLobby}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-xs font-bold text-stone-200 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">로비</span>
              </button>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-stone-950 shadow-md shrink-0">
                <Hand className="w-5 h-5 stroke-[2.5]" />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-lg sm:text-xl tracking-wide text-amber-300 leading-none truncate">
                FINGER CLASH
              </div>
              <div className="text-[10px] text-stone-400 font-bold truncate">
                리얼 손가락 젓가락 게임
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLeaderboardTab(gameMode === 'online' && screen !== 'lobby' ? 'pvp' : 'ai');
                refreshLeaderboard();
                setLeaderboardOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 text-xs font-black"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>랭킹</span>
            </button>

            <button
              type="button"
              onClick={() => setRulesModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-bold"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">규칙</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300"
              aria-label="사운드 토글"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* ================= MAIN CONTENT ================= */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-6">
        {screen === 'lobby' && (
          <div className="space-y-5">
            {/* Hero Title Banner */}
            <div className="relative rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#231d19] via-[#191513] to-[#12100e] p-5 sm:p-6 overflow-hidden shadow-card">
              <div className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl" />
              <div className="pointer-events-none absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-emerald-500/10 blur-3xl" />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-black">
                    <Sparkles className="w-3 h-3" />
                    <span>양손 검지 (1, 1) 시작 · 자유 분배 · 실시간 P2P</span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl text-white tracking-tight">
                    핑거 클래시{' '}
                    <span className="text-amber-400">손가락 대전</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-400 max-w-md">
                    내 손을 직접 끌어 상대 손을 <strong className="text-stone-200">탁!</strong> 치거나,
                    양손의 손가락을 자유롭게 나눠 <strong className="text-emerald-300">역전 수읽기</strong>를 펼치세요.
                  </p>
                </div>

                {/* Personal Best Dual Stats Card (AI Streak + PvP Win Rate) */}
                <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setLeaderboardTab('ai');
                      refreshLeaderboard();
                      setLeaderboardOpen(true);
                    }}
                    className="flex flex-col items-center justify-center rounded-2xl bg-black/35 hover:bg-black/50 border border-stone-800 hover:border-amber-400/50 px-3.5 py-2.5 transition-colors"
                  >
                    <div className="text-[10px] font-bold text-stone-400">AI 최다연승</div>
                    <div className="flex items-center gap-1 font-display text-xl sm:text-2xl text-amber-300 leading-tight mt-0.5">
                      <Flame className="w-4 h-4 text-orange-400" />
                      <span>{bestStreak}연승</span>
                    </div>
                    <div className="text-[10px] font-black text-amber-200/80">
                      {getTierNameFromStreak(bestStreak)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLeaderboardTab('pvp');
                      refreshLeaderboard();
                      setLeaderboardOpen(true);
                    }}
                    className="flex flex-col items-center justify-center rounded-2xl bg-black/35 hover:bg-black/50 border border-stone-800 hover:border-emerald-400/50 px-3.5 py-2.5 transition-colors"
                  >
                    <div className="text-[10px] font-bold text-stone-400">개인대전 승률</div>
                    <div className="font-display text-xl sm:text-2xl text-emerald-300 leading-tight mt-0.5">
                      {pvpStats.wins + pvpStats.losses > 0
                        ? `${calcWinRate(pvpStats.wins, pvpStats.losses).toFixed(1)}%`
                        : '-'}
                    </div>
                    <div className="text-[10px] font-black text-stone-300">
                      {pvpStats.wins}승 {pvpStats.losses}패
                      {pvpStats.draws > 0 ? ` ${pvpStats.draws}무` : ''}
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Profile & Skin Card */}
            <div className="rounded-3xl border border-stone-800 bg-[#181513]/90 p-4 sm:p-5 space-y-4 shadow-card">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label className="text-xs font-black text-stone-300 shrink-0">
                  플레이어 닉네임
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    saveNickname(e.target.value);
                  }}
                  placeholder="랭킹·대전에 표시될 닉네임 (최대 12자)"
                  className="flex-1 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-sm font-bold text-white placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <SkinSelector
                selectedId={skinId}
                onSelect={(skin) => {
                  soundEngine.playPickup();
                  setSkinId(skin.id);
                  saveSkinId(skin.id);
                }}
              />
            </div>

            {/* Primary Mode Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. AI Ranked Streak Challenge */}
              <button
                type="button"
                onClick={handleStartAIRanked}
                className="group relative flex flex-col justify-between text-left rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-stone-900/90 hover:border-amber-300 p-5 shadow-card transition-all active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="p-2.5 rounded-2xl bg-amber-400 text-stone-950 shadow-glow-amber">
                    <Crown className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-[11px] font-black text-amber-300">
                    랭킹 등록
                  </span>
                </div>
                <div className="mt-4 space-y-1">
                  <div className="font-display text-2xl text-white group-hover:text-amber-300 transition-colors">
                    AI 연승 챌린지
                  </div>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    입문부터 절대고수(신) AI까지 연파하며 최고 연승 & 글로벌 랭킹에 도전!
                  </p>
                </div>
              </button>

              {/* 2. P2P Online 1v1 */}
              <button
                type="button"
                onClick={handleOpenOnlineLobby}
                className="group relative flex flex-col justify-between text-left rounded-3xl border border-emerald-400/40 bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-stone-900/90 hover:border-emerald-300 p-5 shadow-card transition-all active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="p-2.5 rounded-2xl bg-emerald-400 text-stone-950 shadow-glow-emerald">
                    <Users className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/40 text-[11px] font-black text-emerald-300">
                    실시간 P2P
                  </span>
                </div>
                <div className="mt-4 space-y-1">
                  <div className="font-display text-2xl text-white group-hover:text-emerald-300 transition-colors">
                    친구 1:1 온라인 대전
                  </div>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    4자리 방 코드·초대 링크로 카톡 친구와 마주 앉아 실시간 손가락 심리전!
                  </p>
                </div>
              </button>
            </div>

            {/* Rules & Free AI Sparring Panel */}
            <div className="rounded-3xl border border-stone-800 bg-[#181513]/90 p-4 sm:p-5 space-y-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-black text-stone-200">
                  <Settings2 className="w-4 h-4 text-amber-400" />
                  <span>게임 규칙 & AI 자유 대련</span>
                </div>
                <span className="text-[11px] text-stone-400">원하는 규칙으로 커스텀 가능</span>
              </div>

              {/* Custom Rule Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRules((r) => ({
                      ...r,
                      overflowMode: r.overflowMode === 'kill' ? 'rollover' : 'kill',
                    }))
                  }
                  className="flex flex-col items-start rounded-2xl border border-stone-700/80 bg-stone-900/80 hover:border-amber-400/60 p-3 text-left transition-colors"
                >
                  <span className="text-[10px] font-bold text-stone-400">5 초과 규칙</span>
                  <span className="text-xs font-black text-amber-300 mt-0.5">
                    {rules.overflowMode === 'kill'
                      ? '5 이상 바로 아웃 (기본)'
                      : '초과 시 나머지 (롤오버)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setRules((r) => ({ ...r, allowRevive: !r.allowRevive }))}
                  className="flex flex-col items-start rounded-2xl border border-stone-700/80 bg-stone-900/80 hover:border-emerald-400/60 p-3 text-left transition-colors"
                >
                  <span className="text-[10px] font-bold text-stone-400">나누기 부활</span>
                  <span
                    className={`text-xs font-black mt-0.5 ${
                      rules.allowRevive ? 'text-emerald-300' : 'text-stone-400'
                    }`}
                  >
                    {rules.allowRevive ? '허용 (죽은 손 살리기 ON)' : '금지 (살아있는 손만)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setRules((r) => ({
                      ...r,
                      turnTimerSeconds:
                        r.turnTimerSeconds === 0 ? 15 : r.turnTimerSeconds === 15 ? 10 : 0,
                    }))
                  }
                  className="flex flex-col items-start rounded-2xl border border-stone-700/80 bg-stone-900/80 hover:border-cyan-400/60 p-3 text-left transition-colors"
                >
                  <span className="text-[10px] font-bold text-stone-400">턴 제한시간</span>
                  <span className="text-xs font-black text-cyan-300 mt-0.5">
                    {rules.turnTimerSeconds === 0 ? '무제한 여유 턴제' : `${rules.turnTimerSeconds}초 스피드전`}
                  </span>
                </button>
              </div>

              {/* AI Difficulty Picker + Free Sparring Launch */}
              <div className="pt-2 border-t border-stone-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="grid grid-cols-4 gap-1.5 flex-1">
                  {(['easy', 'normal', 'hard', 'master'] as AIDifficulty[]).map((diff) => {
                    const prof = AI_OPPONENTS[diff];
                    const selected = freeDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => {
                          soundEngine.playPickup();
                          setFreeDifficulty(diff);
                        }}
                        className={`rounded-xl border py-2 px-1 text-center transition-all ${
                          selected
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-black'
                            : 'bg-stone-900/70 border-stone-800 text-stone-400 hover:text-stone-200 font-bold'
                        }`}
                      >
                        <div className="text-[11px]">{prof.title.split(' ')[1]}</div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleStartAIFree}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-white font-black text-xs sm:text-sm shrink-0 transition-colors"
                >
                  <Bot className="w-4 h-4 text-amber-400" />
                  <span>선택 난이도로 연습</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {screen === 'online_lobby' && (
          <OnlineLobby
            status={onlineStatus}
            statusMessage={onlineMessage}
            roomCode={roomCode}
            brokerIndex={brokerIndex}
            initialJoinCode={initialInviteCode}
            rules={rules}
            selectedSkinId={skinId}
            onSelectSkin={(skin) => {
              setSkinId(skin.id);
              saveSkinId(skin.id);
            }}
            onChangeRules={setRules}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onBack={handleBackToLobby}
          />
        )}

        {screen === 'battle' && (
          <div className="space-y-4">
            {/* Compact Match Status Strip */}
            <div className="flex items-center justify-between gap-2 flex-wrap rounded-2xl border border-stone-800 bg-[#181513]/90 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                {gameMode === 'ai_ranked' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>{currentStreak}연승 중 · {sessionRating} RP</span>
                  </span>
                ) : gameMode === 'online' ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/40 text-emerald-300 text-xs font-black">
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      온라인 스코어 {onlineScore.me} : {onlineScore.opp}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-400/15 border border-sky-400/30 text-sky-300 text-xs font-black">
                    <Bot className="w-3.5 h-3.5" />
                    <span>AI 자유 대련 ({activeAIProfile.title})</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-400">
                <span className="px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-800">
                  {rules.overflowMode === 'kill' ? '5이상 아웃' : '롤오버 룰'}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-stone-900 border border-stone-800">
                  {rules.allowRevive ? '부활 ON' : '부활 OFF'}
                </span>
              </div>
            </div>

            {peerDisconnectedNotice && (
              <div className="rounded-2xl border border-rose-500/60 bg-rose-500/15 px-4 py-3 text-center text-xs sm:text-sm font-bold text-rose-200">
                상대방과의 연결이 끊어졌습니다. 로비로 돌아가 새 방을 만들어주세요.
              </div>
            )}

            {/* Main Realistic Tabletop Arena */}
            <div className="relative">
              <TableArena
                playerHands={playerHands}
                opponentHands={opponentHands}
                turn={turn}
                rules={rules}
                playerName={displayNickname}
                opponentName={opponentDisplayName}
                opponentSubtitle={opponentSubtitle}
                playerSkin={playerSkin}
                opponentSkin={opponentSkin}
                isMyTurnInteractive={turn === 'player' && winner === null && !peerDisconnectedNotice}
                isAnimating={isAnimating}
                attackAnim={attackAnim}
                splitAnim={splitAnim}
                lastResolution={lastResolution}
                turnCount={turnCount}
                timerLeft={timerLeft}
                opponentSelectedHint={opponentSelectedHint}
                opponentThinking={opponentThinking}
                playerEmote={playerEmote}
                opponentEmote={opponentEmote}
                onExecuteAction={handlePlayerExecuteAction}
                onSelectHandHint={handleSelectHandHint}
                measureAttackVectorRef={measureAttackVectorRef}
              />

              {/* Match Result Overlay Modal */}
              {winner && (
                <div className="absolute inset-0 z-40 flex items-center justify-center rounded-[28px] bg-black/70 backdrop-blur-[3px] p-4">
                  <div className="w-full max-w-sm rounded-3xl border border-stone-700 bg-[#1a1715]/98 p-6 text-center shadow-2xl space-y-4">
                    <div
                      className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl mx-auto ${
                        winner === 'player'
                          ? 'bg-amber-400 text-stone-950 shadow-glow-amber'
                          : winner === 'opponent'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/50'
                          : 'bg-stone-800 text-stone-200'
                      }`}
                    >
                      {winner === 'player' ? (
                        <Trophy className="w-8 h-8" />
                      ) : (
                        <Swords className="w-7 h-7" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <h2
                        className={`font-display text-3xl sm:text-4xl ${
                          winner === 'player'
                            ? 'text-amber-300'
                            : winner === 'opponent'
                            ? 'text-rose-400'
                            : 'text-stone-200'
                        }`}
                      >
                        {winner === 'player'
                          ? '승리!!'
                          : winner === 'opponent'
                          ? '패배…'
                          : '무승부!'}
                      </h2>
                      <p className="text-xs sm:text-sm text-stone-300">
                        {winner === 'player'
                          ? `${turnCount}턴 만에 ${opponentDisplayName}의 양손을 모두 아웃시켰습니다!`
                          : winner === 'opponent'
                          ? `${opponentDisplayName}에게 아쉽게 패배했습니다.`
                          : '동일 국면이 반복되어 무승부로 종료되었습니다.'}
                      </p>
                    </div>

                    {gameMode === 'ai_ranked' && winner === 'player' && (
                      <div className="rounded-2xl bg-amber-400/15 border border-amber-400/40 px-4 py-2.5 text-xs space-y-1">
                        <div className="font-black text-amber-300">
                          🔥 현재 {currentStreak}연승 돌파! ({sessionRating} RP)
                        </div>
                        {lastRecordUpdated && (
                          <div className="text-emerald-300 font-bold">
                            명예의 전당 랭킹에 자동 기록되었습니다!
                          </div>
                        )}
                        <div className="text-stone-300">
                          다음 상대:{' '}
                          <strong className="text-white">
                            {getRankedOpponentForStreak(currentStreak).name} (
                            {getRankedOpponentForStreak(currentStreak).title})
                          </strong>
                        </div>
                      </div>
                    )}

                    {gameMode === 'online' && (
                      <div className="space-y-2">
                        {lastRecordUpdated && (
                          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-2.5 text-xs space-y-0.5">
                            <div className="font-black text-emerald-300">
                              개인대전 공식 전적 반영 완료!
                            </div>
                            <div className="text-stone-200 font-bold">
                              누적 {pvpStats.wins}승 {pvpStats.losses}패
                              {pvpStats.draws > 0 ? ` ${pvpStats.draws}무` : ''} · 승률{' '}
                              {pvpStats.wins + pvpStats.losses > 0
                                ? `${calcWinRate(pvpStats.wins, pvpStats.losses).toFixed(1)}%`
                                : '-'}
                            </div>
                          </div>
                        )}
                        <div className="text-xs font-bold text-stone-300">
                          {oppRematchReady && !myRematchReady && (
                            <span className="text-emerald-300 animate-pulse">
                              상대가 재대결을 원하고 있습니다!
                            </span>
                          )}
                          {myRematchReady && !oppRematchReady && (
                            <span className="text-amber-300">
                              상대의 재대결 수락을 기다리는 중…
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="button"
                        disabled={gameMode === 'online' && myRematchReady && !oppRematchReady}
                        onClick={handleRematch}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-stone-950 font-display text-xl shadow-glow-amber transition-transform active:scale-95 disabled:opacity-60"
                      >
                        <RefreshCw className="w-5 h-5" />
                        <span>
                          {gameMode === 'ai_ranked' && winner === 'player'
                            ? `${currentStreak + 1}연승 도전하기!`
                            : gameMode === 'online'
                            ? myRematchReady
                              ? '상대 수락 대기 중…'
                              : '한 판 더! (선공 교대)'
                            : '다시 한 판 붙기'}
                        </span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLeaderboardTab(gameMode === 'online' ? 'pvp' : 'ai');
                            refreshLeaderboard();
                            setLeaderboardOpen(true);
                          }}
                          className="py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 text-xs font-black"
                        >
                          랭킹 보기
                        </button>
                        <button
                          type="button"
                          onClick={handleBackToLobby}
                          className="py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 text-xs font-black"
                        >
                          로비로
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Emote Bar (especially fun in Online 1:1!) */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-stone-800 bg-[#181513]/80 px-3.5 py-2">
              <span className="text-[11px] font-bold text-stone-400 shrink-0">감정표현</span>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {EMOTES.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendEmote(emoji)}
                    className="w-9 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-lg flex items-center justify-center transition-transform active:scale-90 shrink-0"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Turn Log */}
            {turnLogs.length > 0 && (
              <div className="rounded-2xl border border-stone-800/80 bg-[#151210]/85 p-3 space-y-1.5">
                <div className="text-[11px] font-black text-stone-400">최근 대국 기보</div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {turnLogs.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 text-xs text-stone-300"
                    >
                      <span className="text-[10px] font-mono text-stone-500 shrink-0">
                        #{item.turn}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          item.actor === 'player' ? 'bg-amber-400' : 'bg-rose-400'
                        }`}
                      />
                      <span className={item.killedHand ? 'text-rose-300 font-bold' : ''}>
                        {item.narration}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ================= MODALS ================= */}
      <LeaderboardModal
        open={leaderboardOpen}
        initialTab={leaderboardTab}
        aiEntries={aiRankings}
        pvpEntries={pvpRankings}
        loading={leaderboardLoading}
        currentUserId={currentUserId}
        onRefresh={refreshLeaderboard}
        onClose={() => setLeaderboardOpen(false)}
      />

      <RulesModal open={rulesModalOpen} onClose={() => setRulesModalOpen(false)} />
    </div>
  );
}

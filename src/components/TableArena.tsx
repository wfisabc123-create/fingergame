import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Flame,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  getValidSplitOptions,
  previewAttackResult,
  sideToIndex,
} from '../game/engine';
import { soundEngine } from '../game/sound';
import type {
  ActionResolution,
  GameAction,
  GameRules,
  HandSide,
  HandSkinProfile,
  HandsPair,
  TurnOwner,
} from '../game/types';
import { RealisticHand } from './RealisticHand';

export interface AttackAnimationState {
  actor: TurnOwner;
  from: HandSide;
  to: HandSide;
  dx: number;
  dy: number;
  phase: 'lunge' | 'impact' | 'return';
  killedHand: boolean;
  rolledOver: boolean;
  addedAmount: number;
  rawSum: number;
}

export interface SplitAnimationState {
  actor: TurnOwner;
  revived: boolean;
}

interface TableArenaProps {
  playerHands: HandsPair;
  opponentHands: HandsPair;
  turn: TurnOwner;
  rules: GameRules;
  playerName: string;
  opponentName: string;
  opponentSubtitle?: string;
  playerSkin: HandSkinProfile;
  opponentSkin: HandSkinProfile;
  isMyTurnInteractive: boolean;
  isAnimating: boolean;
  attackAnim: AttackAnimationState | null;
  splitAnim: SplitAnimationState | null;
  lastResolution: ActionResolution | null;
  turnCount: number;
  timerLeft: number | null;
  opponentSelectedHint: HandSide | null;
  opponentThinking: boolean;
  playerEmote: string | null;
  opponentEmote: string | null;
  onExecuteAction: (action: GameAction, vector?: { dx: number; dy: number }) => void;
  onSelectHandHint?: (hand: HandSide | null) => void;
  measureAttackVectorRef: React.MutableRefObject<
    ((actor: TurnOwner, from: HandSide, to: HandSide) => { dx: number; dy: number }) | null
  >;
}

export const TableArena: React.FC<TableArenaProps> = ({
  playerHands,
  opponentHands,
  turn,
  rules,
  playerName,
  opponentName,
  opponentSubtitle,
  playerSkin,
  opponentSkin,
  isMyTurnInteractive,
  isAnimating,
  attackAnim,
  splitAnim,
  lastResolution,
  turnCount,
  timerLeft,
  opponentSelectedHint,
  opponentThinking,
  playerEmote,
  opponentEmote,
  onExecuteAction,
  onSelectHandHint,
  measureAttackVectorRef,
}) => {
  const [selectedHand, setSelectedHand] = useState<HandSide | null>(null);
  const [splitDrawerOpen, setSplitDrawerOpen] = useState(false);
  const [splitPreview, setSplitPreview] = useState<HandsPair | null>(null);

  // Drag-and-drop state
  const [dragState, setDragState] = useState<{
    from: HandSide;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    active: boolean;
    hoverTarget: { kind: 'opponent'; side: HandSide } | { kind: 'self_split' } | null;
  } | null>(null);

  const oppLeftRef = useRef<HTMLDivElement | null>(null);
  const oppRightRef = useRef<HTMLDivElement | null>(null);
  const plyLeftRef = useRef<HTMLDivElement | null>(null);
  const plyRightRef = useRef<HTMLDivElement | null>(null);

  const getHandElement = (owner: TurnOwner, side: HandSide) => {
    if (owner === 'opponent') {
      return side === 'left' ? oppLeftRef.current : oppRightRef.current;
    }
    return side === 'left' ? plyLeftRef.current : plyRightRef.current;
  };

  // Expose live vector measurement for AI & Online opponent attacks too
  useEffect(() => {
    measureAttackVectorRef.current = (actor, from, to) => {
      const targetOwner: TurnOwner = actor === 'player' ? 'opponent' : 'player';
      const fromEl = getHandElement(actor, from);
      const toEl = getHandElement(targetOwner, to);
      if (!fromEl || !toEl) {
        return { dx: 0, dy: actor === 'player' ? -150 : 150 };
      }
      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();
      const fCx = fRect.left + fRect.width / 2;
      const fCy = fRect.top + fRect.height / 2;
      const tCx = tRect.left + tRect.width / 2;
      const tCy = tRect.top + tRect.height / 2;
      return {
        dx: (tCx - fCx) * 0.78,
        dy: (tCy - fCy) * 0.72,
      };
    };
  }, [measureAttackVectorRef]);

  // Clear local selection when turn leaves player
  useEffect(() => {
    if (!isMyTurnInteractive) {
      setSelectedHand(null);
      setSplitDrawerOpen(false);
      setSplitPreview(null);
      setDragState(null);
    }
  }, [isMyTurnInteractive]);

  // Sync hand selection hint for online opponent
  useEffect(() => {
    onSelectHandHint?.(selectedHand);
  }, [selectedHand, onSelectHandHint]);

  const validSplits = useMemo(
    () => getValidSplitOptions(playerHands, rules, false),
    [playerHands, rules]
  );

  const activeAttackerSide: HandSide | null = dragState?.active
    ? dragState.from
    : selectedHand;

  const activeAttackerVal = activeAttackerSide
    ? playerHands[sideToIndex(activeAttackerSide)]
    : 0;

  const getOpponentPreviewBadge = (oppSide: HandSide) => {
    if (!isMyTurnInteractive || !activeAttackerSide || activeAttackerVal <= 0) return null;
    const defVal = opponentHands[sideToIndex(oppSide)];
    if (defVal <= 0) return null;
    const res = previewAttackResult(defVal, activeAttackerVal, rules.overflowMode);
    if (res.killed) {
      return { text: `+${activeAttackerVal} → OUT!`, tone: 'kill' as const };
    }
    if (res.rolledOver) {
      return { text: `+${activeAttackerVal} → 롤오버 ${res.nextVal}`, tone: 'rollover' as const };
    }
    return { text: `+${activeAttackerVal} → ${res.nextVal}`, tone: 'normal' as const };
  };

  // --- Pointer Drag & Click handlers on Player Hands ---
  const handlePlayerHandPointerDown = (
    side: HandSide,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!isMyTurnInteractive || isAnimating) return;
    const val = playerHands[sideToIndex(side)];
    if (val <= 0) {
      // Clicking dead hand when split revive is possible opens split drawer!
      if (validSplits.length > 0) {
        soundEngine.playPickup();
        setSelectedHand(null);
        setSplitDrawerOpen(true);
      }
      return;
    }

    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      from: side,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      active: false,
      hoverTarget: null,
    });
  };

  const detectHoverTarget = (
    clientX: number,
    clientY: number,
    fromSide: HandSide
  ): { kind: 'opponent'; side: HandSide } | { kind: 'self_split' } | null => {
    const pad = 18;
    const hitRect = (el: HTMLDivElement | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
      );
    };

    if (opponentHands[0] > 0 && hitRect(oppLeftRef.current)) {
      return { kind: 'opponent', side: 'left' };
    }
    if (opponentHands[1] > 0 && hitRect(oppRightRef.current)) {
      return { kind: 'opponent', side: 'right' };
    }
    const otherSide: HandSide = fromSide === 'left' ? 'right' : 'left';
    if (validSplits.length > 0 && hitRect(getHandElement('player', otherSide))) {
      return { kind: 'self_split' };
    }
    return null;
  };

  const handlePlayerHandPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const dist = Math.hypot(dx, dy);
    const active = dragState.active || dist > 12;

    if (active && !dragState.active) {
      soundEngine.playPickup();
      setSplitDrawerOpen(false);
      setSplitPreview(null);
    }

    const hoverTarget = active ? detectHoverTarget(e.clientX, e.clientY, dragState.from) : null;
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            dx,
            dy,
            active,
            hoverTarget,
          }
        : null
    );
  };

  const handlePlayerHandPointerUp = (
    side: HandSide,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!dragState) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const finished = dragState;
    setDragState(null);

    if (finished.active) {
      if (finished.hoverTarget?.kind === 'opponent') {
        const vec = measureAttackVectorRef.current?.('player', finished.from, finished.hoverTarget.side);
        setSelectedHand(null);
        onExecuteAction(
          { type: 'attack', from: finished.from, to: finished.hoverTarget.side },
          vec
        );
      } else if (finished.hoverTarget?.kind === 'self_split' && validSplits.length > 0) {
        soundEngine.playPickup();
        setSelectedHand(null);
        setSplitDrawerOpen(true);
      }
      return;
    }

    // Was a click/tap (not a drag)
    if (selectedHand === side) {
      setSelectedHand(null);
    } else {
      soundEngine.playPickup();
      setSplitDrawerOpen(false);
      setSplitPreview(null);
      setSelectedHand(side);
    }
  };

  const handleOpponentHandClick = (oppSide: HandSide) => {
    if (!isMyTurnInteractive || isAnimating) return;
    if (opponentHands[sideToIndex(oppSide)] <= 0) return;

    // Auto-select if only one player hand is alive!
    let attacker: HandSide | null = selectedHand;
    if (!attacker) {
      if (playerHands[0] > 0 && playerHands[1] === 0) attacker = 'left';
      else if (playerHands[1] > 0 && playerHands[0] === 0) attacker = 'right';
      else if (playerHands[0] > 0 && playerHands[0] === playerHands[1]) attacker = oppSide;
    }

    if (!attacker) {
      // Subtle feedback: ask user to pick which hand to attack with
      soundEngine.playTick(false);
      return;
    }

    const vec = measureAttackVectorRef.current?.('player', attacker, oppSide);
    setSelectedHand(null);
    onExecuteAction({ type: 'attack', from: attacker, to: oppSide }, vec);
  };

  const computeHandTransform = (owner: TurnOwner, side: HandSide): React.CSSProperties => {
    // 1. Live pointer drag on player's hand
    if (owner === 'player' && dragState?.active && dragState.from === side) {
      return {
        transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.08)`,
        zIndex: 50,
        transition: 'none',
      };
    }

    // 2. Attack lunge animation
    if (attackAnim && attackAnim.actor === owner && attackAnim.from === side) {
      if (attackAnim.phase === 'lunge' || attackAnim.phase === 'impact') {
        const tilt = attackAnim.dx > 20 ? 12 : attackAnim.dx < -20 ? -12 : 0;
        return {
          transform: `translate3d(${attackAnim.dx}px, ${attackAnim.dy}px, 0) rotate(${tilt}deg) scale(1.1)`,
          zIndex: 45,
          transition: 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1)',
        };
      }
      return {
        transform: 'translate3d(0px, 0px, 0) scale(1)',
        zIndex: 35,
        transition: 'transform 230ms cubic-bezier(0.25, 1, 0.5, 1)',
      };
    }

    // 3. Split shuffle gather-together animation
    if (splitAnim && splitAnim.actor === owner) {
      const inwardX = side === 'left' ? 30 : -30;
      return {
        transform: `translate3d(${inwardX}px, 0px, 0) scale(1.04)`,
        transition: 'transform 190ms cubic-bezier(0.34, 1.56, 0.64, 1)',
      };
    }

    return {
      transform: 'translate3d(0px, 0px, 0)',
      transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
    };
  };

  const isImpactOn = (owner: TurnOwner, side: HandSide) => {
    if (!attackAnim || attackAnim.phase !== 'impact') return false;
    const targetOwner: TurnOwner = attackAnim.actor === 'player' ? 'opponent' : 'player';
    return targetOwner === owner && attackAnim.to === side;
  };

  const shakeClass =
    attackAnim?.phase === 'impact'
      ? attackAnim.killedHand
        ? 'animate-table-shake-hard'
        : 'animate-table-shake'
      : '';

  const displayedPlayerHands: HandsPair =
    splitDrawerOpen && splitPreview ? splitPreview : playerHands;

  const canSplitNow = isMyTurnInteractive && !isAnimating && validSplits.length > 0;

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Wood-framed Felt Tabletop Arena */}
      <div
        className={`relative rounded-[28px] p-2 sm:p-3 bg-gradient-to-b from-[#4a2e1b] via-[#342012] to-[#24150c] border border-amber-900/60 shadow-table ${shakeClass}`}
      >
        {/* Inner Felt Surface */}
        <div
          className="relative rounded-[22px] overflow-hidden border border-emerald-950/80 px-3 py-3 sm:px-6 sm:py-5"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, #1e4637 0%, #143227 52%, #0c1f18 100%)',
          }}
        >
          {/* Subtle felt table markings */}
          <div className="pointer-events-none absolute inset-4 rounded-2xl border border-amber-200/[0.08]" />
          <div className="pointer-events-none absolute left-8 right-8 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-amber-200/20 to-transparent" />

          {/* ================= OPPONENT HEADER ================= */}
          <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-3 h-3 rounded-full shrink-0 transition-all ${
                  turn === 'opponent'
                    ? 'bg-rose-400 shadow-[0_0_12px_#fb7185] animate-pulse'
                    : 'bg-stone-600'
                }`}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm sm:text-base text-stone-100 truncate">
                    {opponentName}
                  </span>
                  {opponentSubtitle && (
                    <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/10 text-[10px] font-bold text-amber-300 shrink-0">
                      {opponentSubtitle}
                    </span>
                  )}
                </div>
                {opponentThinking && (
                  <div className="text-[11px] text-rose-300 font-bold animate-pulse">
                    상대가 수를 고민 중…
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {opponentEmote && (
                <div
                  key={opponentEmote + turnCount}
                  className="px-3 py-1 rounded-full bg-stone-950/90 border border-amber-400/50 text-base shadow-lg animate-emote-pop"
                >
                  {opponentEmote}
                </div>
              )}
              <div className="px-2.5 py-1 rounded-full bg-black/35 border border-white/10 text-[11px] font-bold text-stone-300">
                턴 #{turnCount}
              </div>
            </div>
          </div>

          {/* ================= OPPONENT HANDS ================= */}
          <div className="relative z-20 flex items-center justify-around py-1 sm:py-2">
            {(['left', 'right'] as HandSide[]).map((side) => {
              const idx = sideToIndex(side);
              const val = opponentHands[idx];
              const previewBadge = getOpponentPreviewBadge(side);
              const impact = isImpactOn('opponent', side);
              const isDragTarget =
                dragState?.active &&
                dragState.hoverTarget?.kind === 'opponent' &&
                dragState.hoverTarget.side === side;
              const isTargetable =
                isMyTurnInteractive &&
                val > 0 &&
                (activeAttackerSide !== null ||
                  (playerHands[0] > 0 && playerHands[1] === 0) ||
                  (playerHands[1] > 0 && playerHands[0] === 0) ||
                  (playerHands[0] > 0 && playerHands[0] === playerHands[1]));

              return (
                <div
                  key={`opp-${side}`}
                  ref={side === 'left' ? oppLeftRef : oppRightRef}
                  onClick={() => handleOpponentHandClick(side)}
                  style={computeHandTransform('opponent', side)}
                  className={`relative flex items-center justify-center rounded-3xl p-1 transition-all ${
                    isTargetable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <RealisticHand
                    count={val}
                    side={side}
                    perspective="opponent"
                    skin={opponentSkin}
                    isSelected={opponentSelectedHint === side && turn === 'opponent'}
                    isTargetable={isTargetable}
                    isDragHover={Boolean(isDragTarget)}
                    isDanger={val === 4}
                    isBursting={impact && Boolean(attackAnim?.killedHand)}
                    isHit={impact}
                    isReviving={splitAnim?.actor === 'opponent' && splitAnim.revived}
                    previewBadge={previewBadge}
                  />

                  {/* Impact Ripple & Floating Damage */}
                  {impact && attackAnim && (
                    <>
                      <div
                        className={`pointer-events-none absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4 animate-impact-ring ${
                          attackAnim.killedHand ? 'border-rose-400' : 'border-amber-300'
                        }`}
                      />
                      <div
                        className={`pointer-events-none absolute left-1/2 top-1/2 z-40 font-display text-3xl sm:text-4xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] animate-float-pop ${
                          attackAnim.killedHand
                            ? 'text-rose-400'
                            : attackAnim.rolledOver
                            ? 'text-cyan-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {attackAnim.killedHand
                          ? 'OUT!'
                          : attackAnim.rolledOver
                          ? `ROLL ${attackAnim.rawSum - 5}!`
                          : `+${attackAnim.addedAmount}`}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* ================= CENTER TABLE DIVIDER / STATUS ================= */}
          <div className="relative z-10 my-2 sm:my-3 flex flex-col items-center justify-center gap-1.5">
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <div
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs sm:text-sm font-black shadow-md transition-all ${
                  turn === 'player'
                    ? 'bg-amber-400 text-stone-950 border-amber-200 shadow-glow-amber'
                    : 'bg-stone-900/90 text-rose-300 border-rose-500/50'
                }`}
              >
                {turn === 'player' ? (
                  <>
                    <Swords className="w-4 h-4" />
                    <span>
                      {selectedHand
                        ? `${selectedHand === 'left' ? '왼손' : '오른손'} 선택됨 — 칠 상대 손을 선택!`
                        : '내 턴! 손을 끌어 치거나 탭하세요'}
                    </span>
                  </>
                ) : (
                  <>
                    <Flame className="w-4 h-4 animate-pulse" />
                    <span>{opponentName}의 턴</span>
                  </>
                )}
              </div>

              {timerLeft !== null && rules.turnTimerSeconds > 0 && (
                <div
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-black ${
                    timerLeft <= 4
                      ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                      : 'bg-stone-900/90 text-amber-200 border-stone-600'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{timerLeft}s</span>
                </div>
              )}
            </div>

            {lastResolution && (
              <div className="text-[11px] sm:text-xs font-bold text-emerald-100/80 bg-black/30 px-3 py-1 rounded-full border border-white/5 text-center max-w-full truncate">
                {lastResolution.narration}
              </div>
            )}
          </div>

          {/* ================= PLAYER HANDS ================= */}
          <div className="relative z-30 flex items-center justify-around py-1 sm:py-2 touch-none">
            {(['left', 'right'] as HandSide[]).map((side) => {
              const idx = sideToIndex(side);
              const val = displayedPlayerHands[idx];
              const actualVal = playerHands[idx];
              const impact = isImpactOn('player', side);
              const isSelfSplitHover =
                dragState?.active &&
                dragState.from !== side &&
                dragState.hoverTarget?.kind === 'self_split';

              return (
                <div
                  key={`ply-${side}`}
                  ref={side === 'left' ? plyLeftRef : plyRightRef}
                  onPointerDown={(e) => handlePlayerHandPointerDown(side, e)}
                  onPointerMove={handlePlayerHandPointerMove}
                  onPointerUp={(e) => handlePlayerHandPointerUp(side, e)}
                  onPointerCancel={() => setDragState(null)}
                  style={computeHandTransform('player', side)}
                  className={`relative flex items-center justify-center rounded-3xl p-1 select-none touch-none ${
                    isMyTurnInteractive && (actualVal > 0 || validSplits.length > 0)
                      ? 'cursor-grab active:cursor-grabbing'
                      : 'cursor-default'
                  }`}
                >
                  <RealisticHand
                    count={val}
                    side={side}
                    perspective="player"
                    skin={playerSkin}
                    isSelected={selectedHand === side || (dragState?.active && dragState.from === side)}
                    isDragHover={Boolean(isSelfSplitHover)}
                    isDanger={actualVal === 4}
                    isBursting={impact && Boolean(attackAnim?.killedHand)}
                    isHit={impact}
                    isReviving={splitAnim?.actor === 'player' && splitAnim.revived}
                    isSplitPreview={Boolean(splitDrawerOpen && splitPreview)}
                    previewBadge={
                      isSelfSplitHover
                        ? { text: '놓으면 나누기!', tone: 'rollover' }
                        : null
                    }
                  />

                  {/* Impact Ripple & Floating Damage */}
                  {impact && attackAnim && (
                    <>
                      <div
                        className={`pointer-events-none absolute left-1/2 top-1/2 w-24 h-24 rounded-full border-4 animate-impact-ring ${
                          attackAnim.killedHand ? 'border-rose-400' : 'border-amber-300'
                        }`}
                      />
                      <div
                        className={`pointer-events-none absolute left-1/2 top-1/2 z-40 font-display text-3xl sm:text-4xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] animate-float-pop ${
                          attackAnim.killedHand
                            ? 'text-rose-400'
                            : attackAnim.rolledOver
                            ? 'text-cyan-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {attackAnim.killedHand
                          ? 'OUT!'
                          : attackAnim.rolledOver
                          ? `ROLL ${attackAnim.rawSum - 5}!`
                          : `+${attackAnim.addedAmount}`}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* ================= INTERACTIVE SPLIT (REDISTRIBUTE) DRAWER ================= */}
          {splitDrawerOpen && canSplitNow && (
            <div className="relative z-40 mt-2 rounded-2xl bg-stone-950/92 border border-emerald-400/50 p-3 shadow-glow-emerald backdrop-blur-md">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-emerald-300">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>
                    손가락 자유 나누기 (총 {playerHands[0] + playerHands[1]}개 분배)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSplitDrawerOpen(false);
                    setSplitPreview(null);
                  }}
                  className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {validSplits.map(([l, r]) => {
                  const isRevive = (playerHands[0] === 0 || playerHands[1] === 0) && l > 0 && r > 0;
                  const isPreviewing = splitPreview && splitPreview[0] === l && splitPreview[1] === r;
                  return (
                    <button
                      key={`${l}-${r}`}
                      type="button"
                      onMouseEnter={() => setSplitPreview([l, r])}
                      onMouseLeave={() => setSplitPreview(null)}
                      onFocus={() => setSplitPreview([l, r])}
                      onClick={() => {
                        setSplitDrawerOpen(false);
                        setSplitPreview(null);
                        setSelectedHand(null);
                        onExecuteAction({ type: 'split', left: l, right: r });
                      }}
                      className={`group flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-all active:scale-95 ${
                        isPreviewing
                          ? 'bg-emerald-500/25 border-emerald-300 shadow-md'
                          : 'bg-stone-900/90 border-stone-700 hover:border-emerald-400 hover:bg-emerald-500/15'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-black text-base text-white">
                        <span className="text-emerald-300">왼 {l}</span>
                        <span className="text-stone-500 text-xs">:</span>
                        <span className="text-amber-300">오 {r}</span>
                      </div>
                      {isRevive ? (
                        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-300">
                          <Sparkles className="w-3 h-3" /> 죽은 손 부활!
                        </span>
                      ) : (
                        <span className="mt-0.5 text-[10px] text-stone-400">터치해서 분배</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] text-stone-400 text-center">
                버튼 위에 마우스를 올리면 내 손가락이 미리 바뀝니다 · 단순 좌우 맞바꾸기는 금지됩니다
              </p>
            </div>
          )}

          {/* ================= PLAYER FOOTER & ACTION BAR ================= */}
          <div className="relative z-20 mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-3 h-3 rounded-full shrink-0 transition-all ${
                  turn === 'player'
                    ? 'bg-amber-400 shadow-[0_0_12px_#fbbf24] animate-pulse'
                    : 'bg-stone-600'
                }`}
              />
              <span className="font-black text-sm sm:text-base text-stone-100 truncate">
                {playerName}
              </span>
              {playerEmote && (
                <span
                  key={playerEmote + turnCount}
                  className="px-2.5 py-0.5 rounded-full bg-stone-950/90 border border-amber-400/50 text-sm animate-emote-pop"
                >
                  {playerEmote}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!canSplitNow}
              onClick={() => {
                soundEngine.playPickup();
                setSelectedHand(null);
                setSplitPreview(null);
                setSplitDrawerOpen((prev) => !prev);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-black text-xs sm:text-sm border transition-all active:scale-95 ${
                splitDrawerOpen
                  ? 'bg-emerald-400 text-stone-950 border-emerald-200 shadow-glow-emerald'
                  : canSplitNow
                  ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/60 shadow-md'
                  : 'bg-stone-900/60 text-stone-500 border-stone-700/60 cursor-not-allowed'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>손가락 나누기</span>
              {canSplitNow && (
                <span className="px-1.5 py-0.5 rounded-md bg-black/30 text-[10px]">
                  {validSplits.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Subtle UX Hint below table */}
      <div className="mt-2.5 flex items-center justify-center gap-3 text-[11px] text-stone-400 font-medium flex-wrap">
        <span>👆 내 손을 탭→상대 손 탭</span>
        <span className="text-stone-600">|</span>
        <span>✋ 내 손을 상대 손으로 직접 드래그</span>
        <span className="text-stone-600">|</span>
        <span>🔄 내 양손을 겹쳐 나누기</span>
      </div>
    </div>
  );
};

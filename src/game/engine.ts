import type {
  ActionResolution,
  AIDifficulty,
  GameAction,
  GameRules,
  HandSide,
  HandsPair,
  OverflowMode,
  TurnOwner,
} from './types';

export function sideToIndex(side: HandSide): 0 | 1 {
  return side === 'left' ? 0 : 1;
}

export function indexToSide(index: 0 | 1): HandSide {
  return index === 0 ? 'left' : 'right';
}

export function sideLabel(side: HandSide): string {
  return side === 'left' ? '왼손' : '오른손';
}

export function isAllOut(hands: HandsPair): boolean {
  return hands[0] === 0 && hands[1] === 0;
}

export function previewAttackResult(
  defenderVal: number,
  attackerVal: number,
  overflowMode: OverflowMode
): { nextVal: number; rawSum: number; killed: boolean; rolledOver: boolean } {
  const rawSum = defenderVal + attackerVal;
  if (overflowMode === 'kill') {
    if (rawSum >= 5) {
      return { nextVal: 0, rawSum, killed: true, rolledOver: false };
    }
    return { nextVal: rawSum, rawSum, killed: false, rolledOver: false };
  }
  // Rollover mode: exactly 5 is OUT, > 5 wraps around (rawSum - 5)
  if (rawSum === 5) {
    return { nextVal: 0, rawSum, killed: true, rolledOver: false };
  }
  if (rawSum > 5) {
    return { nextVal: rawSum - 5, rawSum, killed: false, rolledOver: true };
  }
  return { nextVal: rawSum, rawSum, killed: false, rolledOver: false };
}

/**
 * Returns all legal split distributions [newLeft, newRight] for a player's hands.
 * Prevents identical state and mirror-swap passes (e.g. [2, 1] -> [1, 2]).
 */
export function getValidSplitOptions(
  hands: HandsPair,
  rules: GameRules,
  dedupeSymmetric = false
): HandsPair[] {
  const [curL, curR] = hands;
  const total = curL + curR;
  if (total <= 1) return [];

  const wasOneDead = curL === 0 || curR === 0;
  const options: HandsPair[] = [];
  const seenCanonical = new Set<string>();

  for (let l = 0; l <= Math.min(4, total); l++) {
    const r = total - l;
    if (r < 0 || r > 4) continue;

    // Disallow no-op or mirror-only swap
    if ((l === curL && r === curR) || (l === curR && r === curL)) continue;

    // Revive check
    if (wasOneDead && !rules.allowRevive && l > 0 && r > 0) continue;

    if (dedupeSymmetric) {
      const key = l <= r ? `${l},${r}` : `${r},${l}`;
      if (seenCanonical.has(key)) continue;
      seenCanonical.add(key);
    }

    options.push([l, r]);
  }

  return options;
}

export function getValidActions(
  actorHands: HandsPair,
  targetHands: HandsPair,
  rules: GameRules,
  dedupeSymmetric = false
): GameAction[] {
  const actions: GameAction[] = [];

  // 1. Attack moves
  const sides: HandSide[] = ['left', 'right'];
  const seenAttackPairs = new Set<string>();

  for (const from of sides) {
    const atkVal = actorHands[sideToIndex(from)];
    if (atkVal <= 0) continue;
    for (const to of sides) {
      const defVal = targetHands[sideToIndex(to)];
      if (defVal <= 0) continue;

      if (dedupeSymmetric) {
        const key = `${atkVal}->${defVal}`;
        if (seenAttackPairs.has(key)) continue;
        seenAttackPairs.add(key);
      }

      actions.push({ type: 'attack', from, to });
    }
  }

  // 2. Split moves
  const splits = getValidSplitOptions(actorHands, rules, dedupeSymmetric);
  for (const [left, right] of splits) {
    actions.push({ type: 'split', left, right });
  }

  return actions;
}

export function isActionValid(
  actorHands: HandsPair,
  targetHands: HandsPair,
  action: GameAction,
  rules: GameRules
): boolean {
  if (action.type === 'attack') {
    return (
      actorHands[sideToIndex(action.from)] > 0 &&
      targetHands[sideToIndex(action.to)] > 0
    );
  }
  const splits = getValidSplitOptions(actorHands, rules, false);
  return splits.some(([l, r]) => l === action.left && r === action.right);
}

export function resolveAction(
  playerHands: HandsPair,
  opponentHands: HandsPair,
  actor: TurnOwner,
  action: GameAction,
  rules: GameRules,
  actorName: string,
  targetName: string
): ActionResolution {
  const prevPlayer: HandsPair = [playerHands[0], playerHands[1]];
  const prevOpponent: HandsPair = [opponentHands[0], opponentHands[1]];
  const nextPlayer: HandsPair = [playerHands[0], playerHands[1]];
  const nextOpponent: HandsPair = [opponentHands[0], opponentHands[1]];

  const actorPair = actor === 'player' ? nextPlayer : nextOpponent;
  const targetPair = actor === 'player' ? nextOpponent : nextPlayer;

  let addedAmount: number | undefined;
  let rawSum: number | undefined;
  let killedHand = false;
  let rolledOver = false;
  let revivedHand = false;
  let narration = '';

  if (action.type === 'attack') {
    const fromIdx = sideToIndex(action.from);
    const toIdx = sideToIndex(action.to);
    const atkVal = actorPair[fromIdx];
    const defVal = targetPair[toIdx];

    const preview = previewAttackResult(defVal, atkVal, rules.overflowMode);
    targetPair[toIdx] = preview.nextVal;
    addedAmount = atkVal;
    rawSum = preview.rawSum;
    killedHand = preview.killed;
    rolledOver = preview.rolledOver;

    if (killedHand) {
      narration = `${actorName}의 ${sideLabel(action.from)}(${atkVal})이(가) ${targetName}의 ${sideLabel(action.to)}(${defVal})을 타격! ${rawSum}개 아웃!`;
    } else if (rolledOver) {
      narration = `${actorName}의 ${sideLabel(action.from)}(${atkVal}) 타격! ${rawSum}개 → 롤오버 ${preview.nextVal}개!`;
    } else {
      narration = `${actorName}의 ${sideLabel(action.from)}(${atkVal})이(가) ${targetName}의 ${sideLabel(action.to)}에 +${atkVal} → ${preview.nextVal}개`;
    }
  } else {
    const wasOneDead = actorPair[0] === 0 || actorPair[1] === 0;
    const prevL = actorPair[0];
    const prevR = actorPair[1];
    actorPair[0] = action.left;
    actorPair[1] = action.right;
    revivedHand = wasOneDead && action.left > 0 && action.right > 0;

    if (revivedHand) {
      narration = `${actorName}, 손가락 나누기로 죽은 손 부활! (${prevL}, ${prevR}) → (${action.left}, ${action.right})`;
    } else {
      narration = `${actorName}, 양손 손가락 나누기! (${prevL}, ${prevR}) → (${action.left}, ${action.right})`;
    }
  }

  let winner: TurnOwner | 'draw' | null = null;
  if (isAllOut(nextOpponent)) {
    winner = 'player';
  } else if (isAllOut(nextPlayer)) {
    winner = 'opponent';
  }

  return {
    actor,
    action,
    prevPlayer,
    prevOpponent,
    nextPlayer,
    nextOpponent,
    addedAmount,
    rawSum,
    killedHand,
    rolledOver,
    revivedHand,
    winner,
    narration,
  };
}

export function encodeStateKey(
  p: HandsPair,
  o: HandsPair,
  turn: TurnOwner
): string {
  const pNorm = p[0] <= p[1] ? `${p[0]}${p[1]}` : `${p[1]}${p[0]}`;
  const oNorm = o[0] <= o[1] ? `${o[0]}${o[1]}` : `${o[1]}${o[0]}`;
  return `${pNorm}|${oNorm}|${turn === 'player' ? 'P' : 'O'}`;
}

// ============================================================
// Smart Chopsticks AI (Minimax + Alpha-Beta + Loop Detection)
// ============================================================

function evaluateState(aiHands: HandsPair, humanHands: HandsPair, rules: GameRules): number {
  if (isAllOut(humanHands)) return 10000;
  if (isAllOut(aiHands)) return -10000;

  const aiAlive = (aiHands[0] > 0 ? 1 : 0) + (aiHands[1] > 0 ? 1 : 0);
  const humanAlive = (humanHands[0] > 0 ? 1 : 0) + (humanHands[1] > 0 ? 1 : 0);

  let score = (aiAlive - humanAlive) * 140;

  // In kill mode, higher fingers on opponent are closer to death; in rollover mode, 4 is vulnerable to 1.
  const dangerWeight = (val: number) => {
    if (val === 0) return 0;
    if (rules.overflowMode === 'kill') {
      if (val === 4) return 38;
      if (val === 3) return 22;
      if (val === 2) return 8;
      return 3;
    }
    // Rollover mode: 4 and 3 slightly more fragile
    if (val === 4) return 18;
    if (val === 3) return 12;
    return 5;
  };

  // Penalize our own vulnerable hands, reward opponent's vulnerable hands
  score -= dangerWeight(aiHands[0]) + dangerWeight(aiHands[1]);
  score += dangerWeight(humanHands[0]) + dangerWeight(humanHands[1]);

  // Flexibility bonus for having diverse finger values
  if (aiAlive === 2 && aiHands[0] !== aiHands[1]) score += 12;
  if (humanAlive === 2 && humanHands[0] !== humanHands[1]) score -= 12;

  return score;
}

function applyActionFast(
  actor: HandsPair,
  target: HandsPair,
  action: GameAction,
  rules: GameRules
): [HandsPair, HandsPair] {
  const nextActor: HandsPair = [actor[0], actor[1]];
  const nextTarget: HandsPair = [target[0], target[1]];
  if (action.type === 'attack') {
    const fi = sideToIndex(action.from);
    const ti = sideToIndex(action.to);
    const res = previewAttackResult(nextTarget[ti], nextActor[fi], rules.overflowMode);
    nextTarget[ti] = res.nextVal;
  } else {
    nextActor[0] = action.left;
    nextActor[1] = action.right;
  }
  return [nextActor, nextTarget];
}

function minimax(
  aiHands: HandsPair,
  humanHands: HandsPair,
  depth: number,
  isAiTurn: boolean,
  alpha: number,
  beta: number,
  rules: GameRules,
  pathVisited: Set<string>,
  memo: Map<string, number>
): number {
  if (isAllOut(humanHands)) return 10000 + depth * 20;
  if (isAllOut(aiHands)) return -10000 - depth * 20;
  if (depth === 0) return evaluateState(aiHands, humanHands, rules);

  const stateKey = encodeStateKey(humanHands, aiHands, isAiTurn ? 'opponent' : 'player');
  if (pathVisited.has(stateKey)) {
    // Cycle detected -> treat as neutral draw slightly discouraged for winning side
    return 0;
  }

  const memoKey = `${stateKey}:${depth}`;
  const cached = memo.get(memoKey);
  if (cached !== undefined) return cached;

  pathVisited.add(stateKey);

  let best: number;
  if (isAiTurn) {
    best = -Infinity;
    const actions = getValidActions(aiHands, humanHands, rules, true);
    if (actions.length === 0) {
      pathVisited.delete(stateKey);
      return -10000;
    }

    // Move ordering: check killing attacks first for faster alpha-beta pruning
    actions.sort((a, b) => {
      const aKill =
        a.type === 'attack' &&
        previewAttackResult(
          humanHands[sideToIndex(a.to)],
          aiHands[sideToIndex(a.from)],
          rules.overflowMode
        ).killed
          ? 1
          : 0;
      const bKill =
        b.type === 'attack' &&
        previewAttackResult(
          humanHands[sideToIndex(b.to)],
          aiHands[sideToIndex(b.from)],
          rules.overflowMode
        ).killed
          ? 1
          : 0;
      return bKill - aKill;
    });

    for (const action of actions) {
      const [nextAi, nextHuman] = applyActionFast(aiHands, humanHands, action, rules);
      const val = minimax(
        nextAi,
        nextHuman,
        depth - 1,
        false,
        alpha,
        beta,
        rules,
        pathVisited,
        memo
      );
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
  } else {
    best = Infinity;
    const actions = getValidActions(humanHands, aiHands, rules, true);
    if (actions.length === 0) {
      pathVisited.delete(stateKey);
      return 10000;
    }

    for (const action of actions) {
      const [nextHuman, nextAi] = applyActionFast(humanHands, aiHands, action, rules);
      const val = minimax(
        nextAi,
        nextHuman,
        depth - 1,
        true,
        alpha,
        beta,
        rules,
        pathVisited,
        memo
      );
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
  }

  pathVisited.delete(stateKey);
  memo.set(memoKey, best);
  return best;
}

export function chooseAIMove(
  playerHands: HandsPair,
  aiHands: HandsPair,
  difficulty: AIDifficulty,
  rules: GameRules,
  recentStateCounts?: Map<string, number>
): GameAction {
  const actions = getValidActions(aiHands, playerHands, rules, false);
  if (actions.length === 0) {
    return { type: 'attack', from: 'left', to: 'left' };
  }
  if (actions.length === 1) return actions[0];

  // Immediate winning move check for normal/hard/master (and 70% for easy)
  for (const act of actions) {
    if (act.type === 'attack') {
      const [, nextHuman] = applyActionFast(aiHands, playerHands, act, rules);
      if (isAllOut(nextHuman)) {
        if (difficulty !== 'easy' || Math.random() < 0.7) {
          return act;
        }
      }
    }
  }

  const depthByDiff: Record<AIDifficulty, number> = {
    easy: 1,
    normal: 3,
    hard: 5,
    master: 7,
  };
  const noiseByDiff: Record<AIDifficulty, number> = {
    easy: 180,
    normal: 45,
    hard: 10,
    master: 0,
  };

  const depth = depthByDiff[difficulty];
  const noise = noiseByDiff[difficulty];
  const memo = new Map<string, number>();
  const rootKey = encodeStateKey(playerHands, aiHands, 'opponent');

  const scored = actions.map((action) => {
    const [nextAi, nextHuman] = applyActionFast(aiHands, playerHands, action, rules);
    const pathVisited = new Set<string>([rootKey]);
    let score = minimax(
      nextAi,
      nextHuman,
      depth,
      false,
      -Infinity,
      Infinity,
      rules,
      pathVisited,
      memo
    );

    // Discourage repeating recent states to keep matches dynamic
    if (recentStateCounts) {
      const nextKey = encodeStateKey(nextHuman, nextAi, 'player');
      const seen = recentStateCounts.get(nextKey) || 0;
      if (seen > 0) {
        score -= seen * 60;
      }
    }

    if (noise > 0) {
      score += (Math.random() * 2 - 1) * noise;
    }

    return { action, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick randomly among top-tied moves for natural human-like variety
  const topScore = scored[0].score;
  const tied = scored.filter((item) => Math.abs(item.score - topScore) < 1);
  return tied[Math.floor(Math.random() * tied.length)].action;
}

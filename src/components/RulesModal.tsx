import React from 'react';
import { ArrowLeftRight, BookOpen, Hand, Sparkles, Swords, X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-3xl border border-stone-700 bg-[#1a1715] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800 bg-gradient-to-r from-emerald-600/20 to-teal-600/15">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-2xl text-emerald-300">손가락 게임 규칙 & 조작법</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-stone-300 leading-relaxed">
          <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-black text-amber-300">
              <Hand className="w-4 h-4" />
              <span>1. 기본 시작 & 승리 조건</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-300">
              양쪽 플레이어 모두 양손 검지 <strong>1개씩 (1, 1)</strong>을 펼친 채로 시작합니다.
              상대방의 <strong>양손을 모두 아웃(0, 0)</strong>시키면 승리합니다!
            </p>
          </div>

          <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-black text-rose-300">
              <Swords className="w-4 h-4" />
              <span>2. 공격하기 (손가락 치기)</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-300">
              내 턴에 살아있는 내 손 하나로 상대방의 살아있는 손 하나를 치면,{' '}
              <strong>내 손가락 수만큼 상대방 손가락에 더해집니다.</strong>
            </p>
            <ul className="text-xs text-stone-400 list-disc pl-4 space-y-1 pt-1">
              <li>
                <strong className="text-stone-200">5 이상 아웃 (기본 룰):</strong> 합이 5 이상이 되면 그 손은 즉시 주먹을 쥐고 아웃!
              </li>
              <li>
                <strong className="text-cyan-300">롤오버 룰 (옵션):</strong> 정확히 5일 때만 아웃! 5를 넘으면 <code>합 - 5</code>만큼 남습니다 (예: 3 + 4 = 7 → 2개).
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-stone-900/80 border border-stone-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-black text-emerald-300">
              <ArrowLeftRight className="w-4 h-4" />
              <span>3. 손가락 나누기 (재분배)</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-300">
              공격 대신 내 양손의 손가락 총합을 유지한 채 <strong>자유롭게 양손에 다시 분배</strong>할 수 있습니다.
              (예: <code>3, 1 → 2, 2</code> / 부활 허용 시 <code>2, 0 → 1, 1</code>, <code>4, 0 → 3, 1</code>)
            </p>
            <p className="text-xs text-stone-400">
              ※ 단, <code>(2, 1) → (1, 2)</code>처럼 단순히 좌우 위치만 바꾸며 턴을 넘기는 행위는 금지됩니다.
            </p>
          </div>

          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/40 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-black text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>리얼 손맛 조작 팁</span>
            </div>
            <ul className="text-xs text-stone-200 space-y-1">
              <li>• <strong>드래그 타격:</strong> 내 손을 꾹 눌러 상대 손까지 직접 끌어서 놓으면 바로 칩니다!</li>
              <li>• <strong>탭 타격:</strong> 내 손을 한 번 눌러 들어 올린 뒤, 칠 상대 손을 누르면 공격합니다.</li>
              <li>• <strong>드래그 나누기:</strong> 내 한 손을 내 다른 손 위로 끌어다 겹치면 나누기 패널이 열립니다!</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

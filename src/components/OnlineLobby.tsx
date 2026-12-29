import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  Loader2,
  LogIn,
  RotateCcw,
  Share2,
  Swords,
  Users,
} from 'lucide-react';
import { extractRoomCode, type OnlineStatus } from '../game/online';
import type { GameRules, HandSkinProfile } from '../game/types';
import { SkinSelector } from './SkinSelector';

interface OnlineLobbyProps {
  status: OnlineStatus;
  statusMessage: string;
  roomCode: string;
  brokerIndex?: number;
  initialJoinCode?: string;
  rules: GameRules;
  selectedSkinId: string;
  onSelectSkin: (skin: HandSkinProfile) => void;
  onChangeRules: (rules: GameRules) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onBack: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  status,
  statusMessage,
  roomCode,
  brokerIndex = 0,
  initialJoinCode = '',
  rules,
  selectedSkinId,
  onSelectSkin,
  onChangeRules,
  onCreateRoom,
  onJoinRoom,
  onBack,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined' && roomCode
      ? `${window.location.origin}${window.location.pathname}?room=${roomCode}${
          brokerIndex > 0 ? `&b=${brokerIndex}` : ''
        }`
      : '';

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copyText = async (text: string, which: 'link' | 'code') => {
    if (!text) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    }

    if (which === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const shareInviteLink = async () => {
    if (!inviteUrl) return;
    if (canNativeShare) {
      try {
        await navigator.share({
          title: '핑거 클래시 — 1:1 손가락 게임 초대',
          text: `방 코드 ${roomCode}로 1:1 손가락 게임(젓가락 게임) 한 판 붙자!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await copyText(inviteUrl, 'link');
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <div className="rounded-3xl border border-stone-700/80 bg-[#1a1715]/95 shadow-card overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-rose-500/20 px-4 py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 text-stone-200 text-xs font-bold border border-stone-700"
          >
            <ArrowLeft className="w-4 h-4" />
            로비로
          </button>
          <div className="flex items-center gap-2 font-display text-xl sm:text-2xl text-amber-300">
            <Users className="w-5 h-5" />
            <span>친구 1:1 온라인 대전</span>
          </div>
          <div className="w-16" />
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {initialJoinCode && status === 'connecting' && (
            <div className="rounded-2xl border border-amber-400/50 bg-amber-500/10 p-3.5 text-center space-y-1">
              <div className="inline-flex items-center gap-2 text-amber-300 font-black text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>초대 링크 방 #{initialJoinCode} 자동 연결 중…</span>
              </div>
              <p className="text-xs text-stone-300">호스트와 실시간 연결 중입니다.</p>
            </div>
          )}

          {/* Skin Selector */}
          <SkinSelector selectedId={selectedSkinId} onSelect={onSelectSkin} compact />

          {/* Room Rule Settings (Host applies these when match starts) */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-3.5 space-y-2.5">
            <div className="text-xs font-black text-stone-300">방 룰 설정 (호스트 기준 적용)</div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeRules({
                    ...rules,
                    overflowMode: rules.overflowMode === 'kill' ? 'rollover' : 'kill',
                  })
                }
                className="flex flex-col items-start rounded-xl border border-stone-700 bg-stone-950/70 hover:border-amber-400/60 p-2.5 text-left transition-colors"
              >
                <span className="text-[10px] text-stone-400 font-bold">5 초과 처리</span>
                <span className="text-xs font-black text-amber-300 mt-0.5">
                  {rules.overflowMode === 'kill' ? '5 이상 바로 아웃' : '초과 시 나머지(롤오버)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onChangeRules({ ...rules, allowRevive: !rules.allowRevive })
                }
                className="flex flex-col items-start rounded-xl border border-stone-700 bg-stone-950/70 hover:border-emerald-400/60 p-2.5 text-left transition-colors"
              >
                <span className="text-[10px] text-stone-400 font-bold">나누기로 부활</span>
                <span
                  className={`text-xs font-black mt-0.5 ${
                    rules.allowRevive ? 'text-emerald-300' : 'text-stone-400'
                  }`}
                >
                  {rules.allowRevive ? '허용 (2,0 → 1,1)' : '금지 (생존 손만)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next =
                    rules.turnTimerSeconds === 0
                      ? 15
                      : rules.turnTimerSeconds === 15
                      ? 10
                      : 0;
                  onChangeRules({ ...rules, turnTimerSeconds: next });
                }}
                className="flex flex-col items-start rounded-xl border border-stone-700 bg-stone-950/70 hover:border-cyan-400/60 p-2.5 text-left transition-colors"
              >
                <span className="text-[10px] text-stone-400 font-bold">턴 제한시간</span>
                <span className="text-xs font-black text-cyan-300 mt-0.5">
                  {rules.turnTimerSeconds === 0 ? '무제한 여유' : `${rules.turnTimerSeconds}초 스피드전`}
                </span>
              </button>
            </div>
          </div>

          {status === 'connected' ? (
            <div className="rounded-2xl border border-emerald-400/60 bg-emerald-500/15 p-6 text-center space-y-2">
              <div className="inline-flex items-center gap-2 text-emerald-300 font-display text-2xl">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>대전 상대 연결 완료!</span>
              </div>
              <p className="text-xs text-stone-200 font-bold">테이블로 이동합니다…</p>
            </div>
          ) : status === 'waiting' && roomCode ? (
            <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-5 text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-black">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>친구 입장 대기 중… (초대 링크 공유 후 이 화면을 유지하세요)</span>
              </div>

              <div>
                <div className="text-xs font-bold text-stone-400 mb-1">4자리 방 코드</div>
                <div className="font-display text-6xl tracking-[0.22em] text-amber-300">
                  {roomCode}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => copyText(roomCode, 'code')}
                  className="flex items-center justify-center gap-1.5 py-3 rounded-xl border border-stone-700 bg-stone-800 hover:bg-stone-700 text-white font-black text-xs sm:text-sm"
                >
                  {copiedCode ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedCode ? '코드 복사됨!' : '방 코드 복사'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText(inviteUrl, 'link')}
                  className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs sm:text-sm"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-emerald-800" />
                  ) : (
                    <Link2 className="w-4 h-4" />
                  )}
                  <span>{copiedLink ? '링크 복사됨!' : '초대 링크 복사'}</span>
                </button>
              </div>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={shareInviteLink}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm"
                >
                  <Share2 className="w-4 h-4" />
                  <span>카톡·메신저로 바로 초대 링크 공유</span>
                </button>
              )}

              {inviteUrl && (
                <div className="rounded-xl bg-black/40 border border-stone-800 px-3 py-2 text-[11px] text-stone-400 break-all select-all">
                  {inviteUrl}
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={status === 'creating' || status === 'connecting'}
                onClick={onCreateRoom}
                className="w-full flex items-center justify-between rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 p-4 text-stone-950 shadow-glow-amber transition-transform active:scale-[0.99] disabled:opacity-60"
              >
                <div className="text-left">
                  <div className="font-display text-2xl tracking-wide">새 대전 방 만들기</div>
                  <div className="text-xs font-bold text-stone-900/80">
                    4자리 코드 & 자동 입장 초대 링크 생성 (P2P 실시간 동기화)
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-950 text-amber-400 shrink-0">
                  {status === 'creating' ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <Swords className="w-6 h-6" />
                  )}
                </div>
              </button>

              <div className="flex items-center gap-3 text-xs font-bold text-stone-500">
                <div className="h-px flex-1 bg-stone-800" />
                <span>또는 친구 방 코드로 입장</span>
                <div className="h-px flex-1 bg-stone-800" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onJoinRoom(joinCode);
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="go"
                  value={joinCode}
                  onChange={(e) => setJoinCode(extractRoomCode(e.target.value))}
                  placeholder="4자리 숫자 코드 또는 초대 링크 붙여넣기"
                  className="w-full rounded-xl border border-stone-700 bg-stone-900 px-4 py-3.5 font-display text-2xl tracking-[0.25em] text-center text-white placeholder:text-stone-500 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={joinCode.length !== 4 || status === 'connecting' || status === 'creating'}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 disabled:from-stone-800 disabled:to-stone-800 disabled:text-stone-500 text-white font-display text-2xl transition-transform active:scale-[0.99]"
                >
                  {status === 'connecting' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>방 연결 중…</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-5 h-5" />
                      <span>방 입장하기!</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {statusMessage && status !== 'waiting' && status !== 'connected' && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold text-center space-y-2 ${
                status === 'error' || status === 'disconnected'
                  ? 'border-rose-500/70 bg-rose-500/10 text-rose-300'
                  : 'border-amber-400/50 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div>{statusMessage}</div>
              {status === 'error' && joinCode.length === 4 && (
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinCode)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-black"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>방 #{joinCode} 다시 연결하기</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

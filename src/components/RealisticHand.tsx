import React, { useId } from 'react';
import type { HandSide, HandSkinProfile } from '../game/types';

export interface RealisticHandProps {
  count: number; // 0..4 (or 5 briefly during burst)
  side: HandSide;
  perspective: 'player' | 'opponent';
  skin: HandSkinProfile;
  isSelected?: boolean;
  isTargetable?: boolean;
  isDragHover?: boolean;
  isDanger?: boolean;
  isBursting?: boolean;
  isHit?: boolean;
  isReviving?: boolean;
  isSplitPreview?: boolean;
  previewBadge?: {
    text: string;
    tone: 'normal' | 'kill' | 'rollover';
  } | null;
  compact?: boolean;
}

interface FingerGeom {
  key: 'pinky' | 'ring' | 'middle' | 'index';
  cx: number;
  baseY: number;
  width: number;
  length: number;
  angle: number;
  extendedAt: number; // extended when count >= extendedAt
}

// Base coordinates drawn for Player's LEFT hand (thumb on RIGHT / inner side, fingers pointing UP)
const FINGERS: FingerGeom[] = [
  { key: 'pinky', cx: 48, baseY: 136, width: 22, length: 68, angle: -9, extendedAt: 4 },
  { key: 'ring', cx: 77, baseY: 122, width: 24, length: 84, angle: -3.5, extendedAt: 3 },
  { key: 'middle', cx: 108, baseY: 116, width: 26, length: 94, angle: 1.5, extendedAt: 2 },
  { key: 'index', cx: 139, baseY: 124, width: 25, length: 84, angle: 6, extendedAt: 1 },
];

export const RealisticHand: React.FC<RealisticHandProps> = ({
  count,
  side,
  perspective,
  skin,
  isSelected = false,
  isTargetable = false,
  isDragHover = false,
  isDanger = false,
  isBursting = false,
  isHit = false,
  isReviving = false,
  isSplitPreview = false,
  previewBadge = null,
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const isOut = count === 0 && !isBursting;
  const effectiveCount = isBursting ? 5 : count;

  // Anatomical mirroring so thumbs always face the center of the table
  const flipX = side === 'right' ? -1 : 1;
  const flipY = perspective === 'opponent' ? -1 : 1;

  const isCyber = skin.accessory === 'cyber';
  const showRing = skin.accessory === 'ring';
  const showWatch = skin.accessory === 'watch';
  const showBandage = skin.accessory === 'bandage';

  const shadowOffsetY = isSelected || isDragHover ? 20 : isOut ? 4 : 11;
  const shadowBlur = isSelected || isDragHover ? 16 : 9;
  const shadowOpacity = isSelected || isDragHover ? 0.45 : isOut ? 0.22 : 0.38;

  return (
    <div
      className={`relative select-none transition-all duration-300 ${
        compact ? 'w-20 h-28' : 'w-[134px] h-[182px] sm:w-[164px] sm:h-[222px]'
      } ${isOut ? 'opacity-50 grayscale-[65%] scale-[0.91]' : 'opacity-100'} ${
        isSelected ? (perspective === 'player' ? '-translate-y-4 scale-[1.07]' : 'translate-y-4 scale-[1.07]') : ''
      } ${isDragHover ? 'scale-[1.1]' : ''} ${isHit ? 'scale-[0.93]' : ''}`}
    >
      {/* Targetable / Selected ambient glow */}
      {(isTargetable || isDragHover) && !isOut && (
        <div
          className={`pointer-events-none absolute inset-2 rounded-full blur-xl transition-opacity duration-200 ${
            isDragHover
              ? 'bg-rose-500/45 opacity-100'
              : 'bg-amber-400/30 opacity-85 animate-pulse-ring'
          }`}
        />
      )}

      {isSelected && !isOut && (
        <div
          className="pointer-events-none absolute inset-2 rounded-full blur-xl opacity-80"
          style={{ background: `${skin.accentColor}44` }}
        />
      )}

      {isDanger && !isOut && !isTargetable && !isSelected && (
        <div className="pointer-events-none absolute inset-4 rounded-full bg-rose-500/20 blur-xl animate-pulse" />
      )}

      {isReviving && (
        <div className="pointer-events-none absolute inset-1 rounded-full bg-emerald-400/35 blur-xl animate-ping" />
      )}

      <svg
        viewBox="0 0 210 270"
        className={`w-full h-full overflow-visible transition-transform duration-300 ${
          !isOut && !isSelected && !compact ? 'animate-hand-breathe' : ''
        }`}
        aria-label={`${perspective === 'player' ? '내' : '상대'} ${side === 'left' ? '왼손' : '오른손'} ${count}개`}
      >
        <defs>
          {/* Main skin/glove dorsal gradient */}
          <linearGradient id={`skin_${uid}`} x1="15%" y1="10%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={skin.baseLight} />
            <stop offset="52%" stopColor={skin.baseMid} />
            <stop offset="100%" stopColor={skin.baseDark} />
          </linearGradient>

          {/* Finger cylindrical highlight gradient */}
          <linearGradient id={`finger_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={skin.baseDark} />
            <stop offset="32%" stopColor={skin.baseLight} />
            <stop offset="68%" stopColor={skin.baseMid} />
            <stop offset="100%" stopColor={skin.baseDark} />
          </linearGradient>

          {/* Folded knuckle gradient */}
          <linearGradient id={`folded_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={skin.baseDark} />
            <stop offset="45%" stopColor={skin.baseMid} />
            <stop offset="100%" stopColor={skin.palmShadow} />
          </linearGradient>

          {/* Nail gradient */}
          <linearGradient id={`nail_${uid}`} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor={skin.nailHighlight} />
            <stop offset="55%" stopColor={skin.nailBase} />
            <stop offset="100%" stopColor={skin.baseMid} stopOpacity="0.85" />
          </linearGradient>

          {/* Gold metallic gradient for ring */}
          <linearGradient id={`gold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>

          {/* Realistic tabletop drop shadow */}
          <filter id={`shadow_${uid}`} x="-30%" y="-25%" width="160%" height="165%">
            <feDropShadow
              dx={flipX * 2}
              dy={flipY * shadowOffsetY}
              stdDeviation={shadowBlur}
              floodColor="#000000"
              floodOpacity={shadowOpacity}
            />
          </filter>
        </defs>

        {/* Oriented anatomical hand group */}
        <g
          transform={`translate(105, 135) scale(${flipX}, ${flipY}) translate(-105, -135)`}
          filter={`url(#shadow_${uid})`}
        >
          {/* Wrist & Forearm Cuff */}
          <g>
            <path
              d="M 60 220 L 56 266 Q 100 274 146 266 L 140 220 Z"
              fill={`url(#skin_${uid})`}
              stroke={skin.outlineColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Sleeve / Wristband */}
            {showBandage ? (
              <g>
                <path
                  d="M 55 224 Q 100 232 144 224 L 147 265 Q 100 274 52 265 Z"
                  fill="#e7e5e4"
                  stroke="#57534e"
                  strokeWidth="2"
                />
                <path d="M 55 236 L 145 244" stroke="#a8a29e" strokeWidth="2.2" />
                <path d="M 53 251 L 146 258" stroke="#a8a29e" strokeWidth="2.2" />
                <path d="M 55 247 L 144 233" stroke="#dc2626" strokeWidth="3.2" strokeOpacity="0.85" />
              </g>
            ) : (
              <g>
                <path
                  d="M 54 234 Q 100 242 146 234 L 148 267 Q 100 276 51 267 Z"
                  fill={skin.cuffColor}
                  stroke={skin.outlineColor}
                  strokeWidth="2.2"
                />
                <path
                  d="M 56 242 Q 100 250 144 242"
                  fill="none"
                  stroke={skin.cuffAccent}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              </g>
            )}

            {/* Silver Watch Accessory */}
            {showWatch && (
              <g transform="translate(0, -4)">
                <rect
                  x="57"
                  y="214"
                  width="85"
                  height="16"
                  rx="6"
                  fill="#94a3b8"
                  stroke="#1e293b"
                  strokeWidth="2"
                />
                <ellipse
                  cx="100"
                  cy="222"
                  rx="16"
                  ry="12"
                  fill="#0f172a"
                  stroke="#e2e8f0"
                  strokeWidth="2.6"
                />
                <line x1="100" y1="222" x2="100" y2="215" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                <line x1="100" y1="222" x2="107" y2="224" stroke="#f8fafc" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            )}
          </g>

          {/* 4 Main Fingers (Pinky, Ring, Middle, Index) */}
          {FINGERS.map((f) => {
            const isUp = effectiveCount >= f.extendedAt;
            const halfW = f.width / 2;
            const tipY = f.baseY - f.length;

            return (
              <g
                key={f.key}
                transform={`rotate(${f.angle} ${f.cx} ${f.baseY})`}
              >
                {/* Extended Finger — smoothly scales & slides up/down */}
                <g
                  style={{
                    transformOrigin: `${f.cx}px ${f.baseY}px`,
                    transform: isUp
                      ? 'translateY(0px) scaleY(1)'
                      : 'translateY(14px) scaleY(0.18)',
                    opacity: isUp ? 1 : 0,
                    transition:
                      'transform 0.28s cubic-bezier(0.34, 1.45, 0.64, 1), opacity 0.18s ease',
                  }}
                >
                  {/* Finger silhouette with natural tapering */}
                  <path
                    d={`
                      M ${f.cx - halfW} ${f.baseY + 8}
                      C ${f.cx - halfW - 0.5} ${f.baseY - f.length * 0.45},
                        ${f.cx - halfW * 0.88} ${tipY + 14},
                        ${f.cx - halfW * 0.72} ${tipY + 4}
                      Q ${f.cx} ${tipY - 5} ${f.cx + halfW * 0.72} ${tipY + 4}
                      C ${f.cx + halfW * 0.88} ${tipY + 14},
                        ${f.cx + halfW + 0.5} ${f.baseY - f.length * 0.45},
                        ${f.cx + halfW} ${f.baseY + 8}
                      Z
                    `}
                    fill={`url(#finger_${uid})`}
                    stroke={skin.outlineColor}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />

                  {/* Subtle dorsal light ridge */}
                  <path
                    d={`M ${f.cx - halfW * 0.22} ${f.baseY - 6} L ${f.cx - halfW * 0.16} ${tipY + 22}`}
                    stroke={skin.baseLight}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeOpacity="0.4"
                  />

                  {/* Knuckle Creases (DIP & PIP joints) */}
                  <path
                    d={`M ${f.cx - halfW * 0.55} ${f.baseY - f.length * 0.46} Q ${f.cx} ${f.baseY - f.length * 0.49} ${f.cx + halfW * 0.55} ${f.baseY - f.length * 0.46}`}
                    fill="none"
                    stroke={skin.creaseColor}
                    strokeWidth="1.5"
                    strokeOpacity="0.55"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${f.cx - halfW * 0.42} ${f.baseY - f.length * 0.42} Q ${f.cx} ${f.baseY - f.length * 0.44} ${f.cx + halfW * 0.42} ${f.baseY - f.length * 0.42}`}
                    fill="none"
                    stroke={skin.creaseColor}
                    strokeWidth="1.1"
                    strokeOpacity="0.38"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${f.cx - halfW * 0.45} ${tipY + 25} Q ${f.cx} ${tipY + 23} ${f.cx + halfW * 0.45} ${tipY + 25}`}
                    fill="none"
                    stroke={skin.creaseColor}
                    strokeWidth="1.3"
                    strokeOpacity="0.45"
                    strokeLinecap="round"
                  />

                  {/* Realistic Fingernail */}
                  <path
                    d={`
                      M ${f.cx - halfW * 0.52} ${tipY + 13}
                      L ${f.cx - halfW * 0.48} ${tipY + 5}
                      Q ${f.cx} ${tipY - 1} ${f.cx + halfW * 0.48} ${tipY + 5}
                      L ${f.cx + halfW * 0.52} ${tipY + 13}
                      Q ${f.cx} ${tipY + 16.5} ${f.cx - halfW * 0.52} ${tipY + 13}
                      Z
                    `}
                    fill={`url(#nail_${uid})`}
                    stroke={skin.creaseColor}
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  {/* Nail specular shine */}
                  <ellipse
                    cx={f.cx - halfW * 0.14}
                    cy={tipY + 6.5}
                    rx={halfW * 0.16}
                    ry="3.2"
                    fill="#ffffff"
                    fillOpacity="0.65"
                  />

                  {/* Gold Ring on Ring Finger */}
                  {showRing && f.key === 'ring' && (
                    <g>
                      <rect
                        x={f.cx - halfW * 0.96}
                        y={f.baseY - 22}
                        width={f.width * 0.96}
                        height="8"
                        rx="3"
                        fill={`url(#gold_${uid})`}
                        stroke="#78350f"
                        strokeWidth="1.2"
                      />
                      <circle cx={f.cx} cy={f.baseY - 18} r="2.6" fill="#fef9c3" />
                    </g>
                  )}

                  {/* Cyber knuckle glow */}
                  {isCyber && (
                    <line
                      x1={f.cx - halfW * 0.45}
                      y1={f.baseY - f.length * 0.46}
                      x2={f.cx + halfW * 0.45}
                      y2={f.baseY - f.length * 0.46}
                      stroke="#22d3ee"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  )}
                </g>

                {/* Folded Finger Knuckle Cap (visible when finger is curled into fist) */}
                <g
                  style={{
                    transformOrigin: `${f.cx}px ${f.baseY}px`,
                    transform: isUp ? 'scale(0.7) translateY(8px)' : 'scale(1) translateY(0px)',
                    opacity: isUp ? 0 : 1,
                    transition: 'transform 0.24s ease-out, opacity 0.2s ease',
                  }}
                >
                  <path
                    d={`
                      M ${f.cx - halfW - 1} ${f.baseY + 8}
                      C ${f.cx - halfW - 2} ${f.baseY - 16},
                        ${f.cx + halfW + 2} ${f.baseY - 16},
                        ${f.cx + halfW + 1} ${f.baseY + 8}
                      Z
                    `}
                    fill={`url(#folded_${uid})`}
                    stroke={skin.outlineColor}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  {/* Folded finger tuck shadow */}
                  <path
                    d={`M ${f.cx - halfW * 0.65} ${f.baseY - 5} Q ${f.cx} ${f.baseY - 10} ${f.cx + halfW * 0.65} ${f.baseY - 5}`}
                    fill="none"
                    stroke={skin.baseLight}
                    strokeWidth="2"
                    strokeOpacity="0.45"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })}

          {/* Back of Hand (Dorsum / Metacarpal Body) */}
          <path
            d="
              M 38 148
              C 36 132, 46 120, 62 118
              C 84 112, 122 110, 146 118
              C 158 122, 164 134, 162 152
              C 160 176, 152 204, 141 224
              Q 100 232 58 224
              C 45 204, 40 174, 38 148
              Z
            "
            fill={`url(#skin_${uid})`}
            stroke={skin.outlineColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {/* Subtle Dorsal Hand Sculpting (Tendons & Knuckle Highlights) */}
          <g opacity="0.45">
            <path d="M 62 142 Q 70 172 78 206" fill="none" stroke={skin.baseLight} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M 88 134 Q 93 170 96 206" fill="none" stroke={skin.baseLight} strokeWidth="4" strokeLinecap="round" />
            <path d="M 114 132 Q 114 168 112 206" fill="none" stroke={skin.baseLight} strokeWidth="4" strokeLinecap="round" />
            <path d="M 138 138 Q 134 170 128 204" fill="none" stroke={skin.baseLight} strokeWidth="3.5" strokeLinecap="round" />
          </g>

          {/* 4 MCP Knuckle Dimples / Highlights */}
          <g>
            <ellipse cx="52" cy="136" rx="8" ry="4.5" fill={skin.baseLight} fillOpacity="0.42" />
            <ellipse cx="79" cy="126" rx="9" ry="5" fill={skin.baseLight} fillOpacity="0.46" />
            <ellipse cx="109" cy="122" rx="9.5" ry="5" fill={skin.baseLight} fillOpacity="0.48" />
            <ellipse cx="139" cy="128" rx="9" ry="5" fill={skin.baseLight} fillOpacity="0.45" />
          </g>

          {/* Side Palm Contour Shadow */}
          <path
            d="M 44 156 C 46 184, 52 206, 62 220"
            fill="none"
            stroke={skin.palmShadow}
            strokeWidth="5"
            strokeOpacity="0.32"
            strokeLinecap="round"
          />

          {/* Cyber Glove Tech Pattern on Back of Hand */}
          {isCyber && (
            <g>
              <path
                d="M 68 158 L 100 144 L 132 158 L 122 198 L 78 198 Z"
                fill="#18181b"
                fillOpacity="0.7"
                stroke="#22d3ee"
                strokeWidth="1.8"
              />
              <circle cx="100" cy="174" r="9" fill="#083344" stroke="#22d3ee" strokeWidth="2" />
              <circle cx="100" cy="174" r="3.5" fill="#67e8f9" />
            </g>
          )}

          {/* Thumb (Right / Inner Side) — Tucked in for 0..4, Spread out on 5 burst */}
          <g
            style={{
              transformOrigin: '154px 186px',
              transform:
                effectiveCount >= 5
                  ? 'rotate(18deg) translate(8px, -8px)'
                  : effectiveCount === 0
                  ? 'rotate(-36deg) translate(-16px, -6px)'
                  : 'rotate(-16deg) translate(-6px, 2px)',
              transition: 'transform 0.28s cubic-bezier(0.34, 1.45, 0.64, 1)',
            }}
          >
            <path
              d="
                M 146 196
                C 162 186, 178 164, 184 140
                C 188 126, 178 115, 168 120
                C 158 125, 152 142, 144 156
                L 138 184
                Z
              "
              fill={`url(#skin_${uid})`}
              stroke={skin.outlineColor}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            {/* Thumb joint crease */}
            <path
              d="M 162 146 Q 170 150 177 148"
              fill="none"
              stroke={skin.creaseColor}
              strokeWidth="1.4"
              strokeOpacity="0.5"
              strokeLinecap="round"
            />
            {/* Thumb nail */}
            <path
              d="M 171 124 Q 180 120 182 132 Q 175 136 169 132 Z"
              fill={`url(#nail_${uid})`}
              stroke={skin.creaseColor}
              strokeOpacity="0.4"
              strokeWidth="0.9"
            />
          </g>
        </g>
      </svg>

      {/* Finger Count Pill Badge */}
      {!compact && (
        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-black tracking-tight shadow-md transition-all duration-200 ${
            perspective === 'opponent' ? '-top-2' : '-bottom-2'
          } ${
            isOut
              ? 'bg-stone-900/90 border-stone-700 text-stone-500'
              : isSplitPreview
              ? 'bg-emerald-500 border-emerald-200 text-stone-950 scale-110'
              : count === 4
              ? 'bg-rose-600/95 border-rose-300 text-white'
              : isSelected
              ? 'bg-amber-400 border-amber-100 text-stone-950 scale-110'
              : 'bg-stone-900/90 border-stone-600/80 text-stone-100'
          }`}
        >
          {isOut ? (
            <span>OUT</span>
          ) : (
            <>
              <span className="text-sm leading-none">{count}</span>
              <span className="text-[10px] opacity-80">
                {side === 'left' ? '왼손' : '오른손'}
              </span>
            </>
          )}
        </div>
      )}

      {/* Attack Result Preview Tooltip when this hand is a target */}
      {previewBadge && !isOut && (
        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-3 py-1 rounded-full font-black text-xs border-2 shadow-lg animate-bounce ${
            perspective === 'opponent' ? 'bottom-2' : 'top-2'
          } ${
            previewBadge.tone === 'kill'
              ? 'bg-rose-500 border-rose-200 text-white'
              : previewBadge.tone === 'rollover'
              ? 'bg-cyan-500 border-cyan-200 text-stone-950'
              : 'bg-amber-400 border-amber-100 text-stone-950'
          }`}
        >
          {previewBadge.text}
        </div>
      )}
    </div>
  );
};

"use client";

// src/components/ChilseongBells.tsx
// 칠성방울 — 북두칠성 모양으로 놓인 황금 놋쇠 방울 7개.
// 진행률에 따라 1~7번 방울이 순서대로 점등되고, 탭·완료 순간에는 흔들림/공명 애니메이션이 붙는다.

import type { CSSProperties } from "react";
import { CHILSEONG_BELL_COUNT } from "@/lib/loading/bangulLoading";

interface ChilseongBellsProps {
  litCount: number;
  shakenIndex: number | null;
  shakeId: number;
  finale: boolean;
  ariaLabel: string;
}

// 북두칠성 배치(420×140 좌표계): 국자(1~4번) + 자루(5~7번).
const BELL_POINTS = [
  { x: 44, y: 98 }, // 1 두베(천추)
  { x: 56, y: 48 }, // 2 메라크(천선)
  { x: 118, y: 38 }, // 3 페크다(천기)
  { x: 140, y: 88 }, // 4 메그레즈(천권)
  { x: 208, y: 102 }, // 5 알리오트(옥형)
  { x: 294, y: 76 }, // 6 미자르(개양)
  { x: 378, y: 46 }, // 7 알카이드(요광)
] as const;

// 국자 테두리(1-2-3-4-1)와 자루(4-5-6-7)를 잇는 별자리 선.
const CONSTELLATION_SEGMENTS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 3],
  [3, 4],
  [4, 5],
  [5, 6],
];

// 진짜 한국 전통 둥근 칠성방울(구체형 놋쇠 방울):
// 종(치마) 모양이 아니라 동글동글한 구체 + 가운데 이음새 띠 + 아래쪽 소리 홈(슬릿)과 구멍 디테일.
const SPARKLE_PATH =
  "M 0 -5.2 L 1.4 -1.4 L 5.2 0 L 1.4 1.4 L 0 5.2 L -1.4 1.4 L -5.2 0 L -1.4 -1.4 Z";

export default function ChilseongBells({
  litCount,
  shakenIndex,
  shakeId,
  finale,
  ariaLabel,
}: ChilseongBellsProps) {
  const safeLit = Math.max(0, Math.min(CHILSEONG_BELL_COUNT, Math.floor(litCount)));

  return (
    <svg
      viewBox="0 0 420 140"
      role="img"
      aria-label={ariaLabel}
      data-testid="chilseong-bells"
      data-lit-count={safeLit}
      data-finale={finale ? "true" : "false"}
      className="block h-auto w-full select-none overflow-visible"
    >
      <defs>
        <radialGradient id="bl-gold-grad" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#fffbe0" />
          <stop offset="38%" stopColor="#f2cf75" />
          <stop offset="78%" stopColor="#c48a2a" />
          <stop offset="100%" stopColor="#8d5b14" />
        </radialGradient>
        <radialGradient id="bl-halo-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,238,170,0.55)" />
          <stop offset="100%" stopColor="rgba(255,238,170,0)" />
        </radialGradient>
      </defs>

      {/* 은은한 부채꼴 아치와 작은 별 장식 */}
      <g aria-hidden="true" className="bl-constellation-deco">
        <path
          d="M 16 130 Q 210 -34 404 130"
          fill="none"
          stroke="rgba(232,193,104,0.16)"
          strokeWidth="1"
          strokeDasharray="1 6"
          strokeLinecap="round"
        />
        <path
          d="M 18 22 a 8 8 0 1 0 8.5 12 a 6.6 6.6 0 1 1 -8.5 -12 z"
          fill="rgba(246,223,159,0.34)"
        />
        <circle cx="206" cy="14" r="1.3" fill="rgba(246,223,159,0.5)" />
        <circle cx="336" cy="116" r="1.2" fill="rgba(246,223,159,0.42)" />
        <circle cx="86" cy="18" r="1" fill="rgba(246,223,159,0.38)" />
        <circle cx="398" cy="104" r="1.4" fill="rgba(246,223,159,0.45)" />
      </g>

      {/* 별자리 연결선: 기본 점선 + 점등된 구간의 금빛 실선 */}
      <g aria-hidden="true">
        {CONSTELLATION_SEGMENTS.map(([a, b], segIndex) => {
          const pa = BELL_POINTS[a];
          const pb = BELL_POINTS[b];
          return (
            <line
              key={`base-${segIndex}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke="rgba(232,193,104,0.24)"
              strokeWidth="1.2"
              strokeDasharray="2 5"
              strokeLinecap="round"
            />
          );
        })}
        {CONSTELLATION_SEGMENTS.map(([a, b], segIndex) => {
          const lit = safeLit > Math.max(a, b);
          const pa = BELL_POINTS[a];
          const pb = BELL_POINTS[b];
          return (
            <line
              key={`lit-${segIndex}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              className="bl-constellation-lit"
              stroke="rgba(246,223,159,0.88)"
              strokeWidth="1.8"
              strokeLinecap="round"
              style={{ opacity: lit ? 1 : 0 }}
            />
          );
        })}
      </g>

      {/* 황금 놋쇠 방울 7개 */}
      {BELL_POINTS.map((point, index) => {
        const isLit = index < safeLit || finale;
        const isShaking = shakenIndex === index;
        const isFlashing = isShaking;
        const stateClass = isLit ? "is-lit" : "is-dim";
        const motionClass = isShaking
          ? "bl-bell-shake"
          : finale
            ? "bl-bell-finale"
            : isLit
              ? "bl-bell-sway"
              : "";
        // 흔들림이 다시 시작될 때 CSS 애니메이션이 재생되도록 key를 바꿔 끼운다.
        const innerKey = isShaking ? `bell-shake-${index}-${shakeId}` : `bell-${index}`;

        return (
          <g key={`slot-${index}`} transform={`translate(${point.x} ${point.y})`}>
            <g
              key={innerKey}
              data-bell={index + 1}
              data-lit={isLit ? "true" : "false"}
              className={`bl-bell ${stateClass} ${isFlashing ? "is-flashing" : ""} ${motionClass}`}
              style={{ "--bl-i": index } as CSSProperties}
            >
              <circle r="20" className="bl-bell-halo" fill="url(#bl-halo-grad)" />
              {/* 위쪽 매듭 고리 */}
              <circle
                cx="0"
                cy="-15.6"
                r="3.1"
                className="bl-bell-loop"
                fill="none"
                strokeWidth="1.9"
              />
              {/* 둥근 놋쇠 방울 몸통 (구체형) */}
              <circle cx="0" cy="-0.5" r="13.2" className="bl-bell-body" strokeWidth="1.4" />
              {/* 왼쪽 위 광택 하이라이트 */}
              <ellipse
                cx="-4.6"
                cy="-6.2"
                rx="4.2"
                ry="2.6"
                transform="rotate(-28 -4.6 -6.2)"
                className="bl-bell-gloss"
                aria-hidden="true"
              />
              {/* 가운데 전통 놋쇠 이음새 띠 */}
              <path
                d="M -13.1 -0.6 Q 0 2.8 13.1 -0.6"
                fill="none"
                className="bl-bell-seam"
                strokeWidth="1.3"
                strokeLinecap="round"
                aria-hidden="true"
              />
              {/* 아래쪽 소리 홈(가로 슬릿) + 양끝 둥근 구멍 + 세로 십자 홈 */}
              <path
                d="M -6.8 6.4 Q 0 9.6 6.8 6.4"
                fill="none"
                className="bl-bell-slit"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              />
              <circle cx="-6.9" cy="6.3" r="1.45" className="bl-bell-hole" aria-hidden="true" />
              <circle cx="6.9" cy="6.3" r="1.45" className="bl-bell-hole" aria-hidden="true" />
              <circle cx="0" cy="8.1" r="1.65" className="bl-bell-hole" aria-hidden="true" />
              <path
                d="M 0 3.2 L 0 11.4"
                fill="none"
                className="bl-bell-slit"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              />
              <path
                d={SPARKLE_PATH}
                transform="translate(14 -14)"
                className="bl-bell-sparkle"
                aria-hidden="true"
              />
              {/* 방울 아래 작은 번호 별빛 */}
              <g transform="translate(0 27.5)">
                <circle r="7.6" className="bl-bell-num-bg" strokeWidth="1" />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="bl-bell-num"
                  fontSize="9.5"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {index + 1}
                </text>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

"use client";

import {
  formatEvalScore,
  scoreToWinProbability,
  type EngineScore,
  type MoveClassification,
} from "@/lib/chess/eval-utils";

export interface EvalGraphProps {
  scores: EngineScore[];
  classifications: Array<MoveClassification | null>;
  activePly: number;
  onSelectPly: (ply: number) => void;
}

const WIDTH = 600;
const HEIGHT = 112;
const PAD_X = 12;
const PAD_Y = 10;

export function EvalGraph({
  scores,
  classifications,
  activePly,
  onSelectPly,
}: EvalGraphProps) {
  if (scores.length <= 1) return null;

  const usableW = WIDTH - PAD_X * 2;
  const usableH = HEIGHT - PAD_Y * 2;
  const midY = PAD_Y + usableH / 2;

  const points = scores.map((score, idx) => {
    const winPct = Math.max(0, Math.min(100, scoreToWinProbability(score)));
    const x =
      scores.length === 1
        ? PAD_X
        : PAD_X + (idx / (scores.length - 1)) * usableW;
    const y = PAD_Y + ((100 - winPct) / 100) * usableH;
    return {
      idx,
      x,
      y,
      winPct,
      score,
      classification: classifications[idx] ?? null,
    };
  });

  const polyline = points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    `M ${points[0]!.x.toFixed(1)} ${midY.toFixed(1)} ` +
    points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
    ` L ${points[points.length - 1]!.x.toFixed(1)} ${midY.toFixed(1)} Z`;

  const activePoint =
    points[Math.max(0, Math.min(points.length - 1, activePly))] ?? points[0]!;

  const stepWidth = usableW / Math.max(1, points.length - 1);

  return (
    <div
      data-testid="eval-graph"
      className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-3"
    >
      <div className="flex items-center justify-between text-[11px] text-ink-3">
        <span className="eyebrow">Evaluation Graph</span>
        <span className="font-mono text-accent">
          Ply {activePly} · {formatEvalScore(activePoint.score)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Game evaluation graph showing White advantage across all moves"
        className="h-24 w-full select-none overflow-visible rounded-lg bg-sunken"
      >
        {/* 50% Equal Balance Centerline */}
        <line
          x1={PAD_X}
          y1={midY}
          x2={WIDTH - PAD_X}
          y2={midY}
          style={{ stroke: "var(--line-strong)" }}
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Advantage Fill */}
        <path
          d={areaPath}
          style={{ fill: "color-mix(in oklab, var(--ink) 9%, transparent)" }}
        />

        {/* Evaluation Curve */}
        <polyline
          fill="none"
          style={{ stroke: "var(--ink-2)" }}
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {/* Active Ply Vertical Marker */}
        <line
          x1={activePoint.x}
          y1={PAD_Y}
          x2={activePoint.x}
          y2={HEIGHT - PAD_Y}
          style={{ stroke: "var(--accent)" }}
          strokeWidth="1.5"
        />

        {/* Blunder & Mistake Markers */}
        {points.map((p) => {
          if (
            p.classification !== "blunder" &&
            p.classification !== "mistake" &&
            p.classification !== "inaccuracy"
          ) {
            return null;
          }
          const fill =
            p.classification === "blunder"
              ? "var(--q-blunder)"
              : p.classification === "mistake"
                ? "var(--q-mistake)"
                : "var(--q-inaccuracy)";
          return (
            <circle
              key={`marker-${p.idx}`}
              cx={p.x}
              cy={p.y}
              r={p.classification === "blunder" ? 4.5 : 3.5}
              style={{ fill, stroke: "var(--sunken)" }}
              strokeWidth="1.2"
            />
          );
        })}

        {/* Active Point Highlight */}
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="5"
          style={{ fill: "var(--accent)", stroke: "var(--sunken)" }}
          strokeWidth="1.5"
        />

        {/* Interactive Click/Tap Columns */}
        {points.map((p) => {
          const left = Math.max(0, p.x - stepWidth / 2);
          const colW = Math.min(WIDTH - left, Math.max(12, stepWidth));
          return (
            <rect
              key={`hit-${p.idx}`}
              data-testid={`eval-graph-ply-${p.idx}`}
              aria-label={`Ply ${p.idx}: ${formatEvalScore(p.score)}`}
              x={left}
              y={0}
              width={colW}
              height={HEIGHT}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectPly(p.idx)}
            />
          );
        })}
      </svg>

      <div className="flex items-center justify-between text-[11px] text-ink-3">
        <span>Tap any point to jump to that move</span>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-danger" />
            Blunder
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-warn" />
            Mistake
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-warn" />
            Inaccuracy
          </span>
        </div>
      </div>
    </div>
  );
}

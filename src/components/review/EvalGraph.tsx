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
    return { idx, x, y, winPct, score, classification: classifications[idx] ?? null };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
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
      className="flex flex-col gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-3"
    >
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-bold uppercase tracking-wider text-slate-300">
          Evaluation Graph
        </span>
        <span className="font-mono text-emerald-300">
          Ply {activePly} · {formatEvalScore(activePoint.score)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Game evaluation graph showing White advantage across all moves"
        className="h-24 w-full select-none overflow-visible rounded-xl bg-slate-950/90"
      >
        {/* 50% Equal Balance Centerline */}
        <line
          x1={PAD_X}
          y1={midY}
          x2={WIDTH - PAD_X}
          y2={midY}
          stroke="#475569"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Advantage Fill */}
        <path d={areaPath} fill="rgba(226, 232, 240, 0.16)" />

        {/* Evaluation Curve */}
        <polyline
          fill="none"
          stroke="#e2e8f0"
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
          stroke="#10b981"
          strokeWidth="2"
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
              ? "#f43f5e"
              : p.classification === "mistake"
                ? "#f97316"
                : "#eab308";
          return (
            <circle
              key={`marker-${p.idx}`}
              cx={p.x}
              cy={p.y}
              r={p.classification === "blunder" ? 4.5 : 3.5}
              fill={fill}
              stroke="#020617"
              strokeWidth="1.2"
            />
          );
        })}

        {/* Active Point Highlight */}
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="5"
          fill="#10b981"
          stroke="#020617"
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
              x={left}
              y={0}
              width={colW}
              height={HEIGHT}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectPly(p.idx)}
            >
              <title>
                Ply {p.idx}: {formatEvalScore(p.score)}
              </title>
            </rect>
          );
        })}
      </svg>

      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>Tap any point to jump to that move</span>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Blunder
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            Mistake
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-yellow-400" />
            Inaccuracy
          </span>
        </div>
      </div>
    </div>
  );
}

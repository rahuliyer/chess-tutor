"use client";

import type { Key } from "@lichess-org/chessground/types";
import { Chess, type Square } from "chess.js";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  Lightbulb,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChessBoard,
  type BoardArrow,
  type BoardMoveEvent,
  type MoveBadge,
} from "@/components/board/ChessBoard";
import { EvalBar } from "@/components/board/EvalBar";
import { CoachPanel } from "@/components/coach/CoachPanel";
import { EvalGraph } from "@/components/review/EvalGraph";
import {
  formatEvalScore,
  type EngineScore,
  type MoveClassification,
} from "@/lib/chess/eval-utils";
import { uciLineToSan } from "@/lib/chess/position-facts";
import type { CoachGameReport, TurningPointSummary } from "@/lib/coach/prompts";
import {
  StockfishBrowserClient,
  type AnalyzedPly,
  type FullGameAnalysis,
} from "@/lib/engine/stockfish-client";

export interface GameReviewRecord {
  id: string;
  mode: "sparring" | "free_play" | "imported";
  levelId: number | null;
  levelSlug: string | null;
  playerColor: "w" | "b";
  botElo: number | null;
  pgn: string;
  result: "win" | "loss" | "draw" | "in_progress";
  accuracyWhite: number | null;
  accuracyBlack: number | null;
  acpl: number | null;
  analysisJson: string | null;
  coachReportJson: string | null;
}

interface TimelineMove {
  ply: number;
  moveNumber: number;
  color: "w" | "b";
  san: string;
  uci: string;
  from: Key;
  to: Key;
  fenBefore: string;
  fenAfter: string;
}

interface ParsedTimeline {
  startFen: string;
  moves: TimelineMove[];
}

interface ExploreMoveState {
  baseFen: string;
  afterFen: string;
  san: string;
  uci: string;
  from: Key;
  to: Key;
  evalScore: EngineScore | null;
  evaluating: boolean;
}

const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const BADGE_STYLE: Record<
  MoveClassification,
  { symbol: string; color: string; pill: string; label: string }
> = {
  best: {
    symbol: "★",
    color: "#10b981",
    pill: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    label: "Best",
  },
  excellent: {
    symbol: "!",
    color: "#22c55e",
    pill: "bg-green-500/20 text-green-300 border-green-500/40",
    label: "Excellent",
  },
  good: {
    symbol: "✓",
    color: "#38bdf8",
    pill: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    label: "Good",
  },
  inaccuracy: {
    symbol: "?!",
    color: "#eab308",
    pill: "bg-yellow-500/20 text-yellow-200 border-yellow-500/40",
    label: "Inaccuracy",
  },
  mistake: {
    symbol: "?",
    color: "#f97316",
    pill: "bg-orange-500/20 text-orange-200 border-orange-500/40",
    label: "Mistake",
  },
  blunder: {
    symbol: "??",
    color: "#f43f5e",
    pill: "bg-rose-500/20 text-rose-200 border-rose-500/40",
    label: "Blunder",
  },
};

function parseGameTimeline(pgn: string): ParsedTimeline {
  const loader = new Chess();
  try {
    loader.loadPgn(pgn);
  } catch {
    return { startFen: START_FEN, moves: [] };
  }

  const startHeaderFen = loader.header().FEN;
  const replay = new Chess();
  if (startHeaderFen) {
    try {
      replay.load(startHeaderFen);
    } catch {
      // fall back to standard start
    }
  }
  const startFen = replay.fen();
  const history = loader.history({ verbose: true });
  const moves: TimelineMove[] = [];

  for (let i = 0; i < history.length; i++) {
    const m = history[i]!;
    const fenBefore = replay.fen();
    const applied = replay.move({
      from: m.from,
      to: m.to,
      promotion: m.promotion,
    });
    if (!applied) break;
    moves.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: m.color,
      san: applied.san,
      uci: `${m.from}${m.to}${m.promotion ?? ""}`,
      from: m.from as Key,
      to: m.to as Key,
      fenBefore,
      fenAfter: replay.fen(),
    });
  }

  return { startFen, moves };
}

function parsePersistedAnalysis(
  raw: string | null,
  expectedPlies: number
): FullGameAnalysis | null {
  if (!raw || expectedPlies === 0) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FullGameAnalysis>;
    if (
      !parsed ||
      !Array.isArray(parsed.plies) ||
      parsed.plies.length !== expectedPlies ||
      typeof parsed.accuracyWhite !== "number" ||
      typeof parsed.accuracyBlack !== "number"
    ) {
      return null;
    }
    return parsed as FullGameAnalysis;
  } catch {
    return null;
  }
}

function parsePersistedReport(raw: string | null): CoachGameReport | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CoachGameReport>;
    if (
      !parsed ||
      typeof parsed.headline !== "string" ||
      typeof parsed.overallSummary !== "string" ||
      !Array.isArray(parsed.improvements) ||
      !Array.isArray(parsed.recommendedStudy)
    ) {
      return null;
    }
    return parsed as CoachGameReport;
  } catch {
    return null;
  }
}

function isUciLegalOnFen(fen: string, uci?: string | null): boolean {
  if (!uci || uci.length < 4) return false;
  try {
    const chess = new Chess(fen);
    const res = chess.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion:
        uci.length >= 5 ? (uci[4] as "q" | "r" | "b" | "n") : undefined,
    });
    return Boolean(res);
  } catch {
    return false;
  }
}

function buildTurningPointsForPlayer(
  plies: AnalyzedPly[],
  playerColor: "w" | "b"
): TurningPointSummary[] {
  const playerMistakes = plies
    .filter(
      (p) =>
        p.color === playerColor &&
        (p.classification === "blunder" ||
          p.classification === "mistake" ||
          p.classification === "inaccuracy")
    )
    .sort((a, b) => b.cpl - a.cpl)
    .slice(0, 3);

  return playerMistakes.map((p) => {
    const bestMoveSan = p.bestMoveUci
      ? uciLineToSan(p.fenBefore, [p.bestMoveUci])[0] ?? null
      : null;
    const pvSan = uciLineToSan(p.fenBefore, p.bestPvUci.slice(0, 5));
    return {
      ply: p.ply,
      moveNumber: p.moveNumber,
      color: p.color,
      playedSan: p.san,
      bestMoveSan,
      classification: p.classification,
      cpl: p.cpl,
      fenBefore: p.fenBefore,
      evalBeforeText: formatEvalScore(p.evalBefore),
      evalAfterText: formatEvalScore(p.evalAfter),
      pvSan,
    };
  });
}

export function GameReviewStudio({ game }: { game: GameReviewRecord }) {
  const timeline = useMemo(() => parseGameTimeline(game.pgn), [game.pgn]);
  const initialAnalysis = useMemo(
    () => parsePersistedAnalysis(game.analysisJson, timeline.moves.length),
    [game.analysisJson, timeline.moves.length]
  );
  const initialReport = useMemo(
    () => parsePersistedReport(game.coachReportJson),
    [game.coachReportJson]
  );

  const [analysis, setAnalysis] = useState<FullGameAnalysis | null>(
    initialAnalysis
  );
  const [report, setReport] = useState<CoachGameReport | null>(initialReport);
  const [activePly, setActivePly] = useState<number>(timeline.moves.length);
  const [orientation, setOrientation] = useState<"white" | "black">(
    game.playerColor === "w" ? "white" : "black"
  );
  const [showBestArrow, setShowBestArrow] = useState<boolean>(true);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: timeline.moves.length + 1,
  });
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [persistWarning, setPersistWarning] = useState<string | null>(null);
  const [exploreMove, setExploreMove] = useState<ExploreMoveState | null>(null);

  const engineRef = useRef<StockfishBrowserClient | null>(null);
  const mountedRef = useRef(true);
  const analysisSessionRef = useRef(0);
  const exploreSessionRef = useRef(0);
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    const client = new StockfishBrowserClient();
    engineRef.current = client;

    return () => {
      mountedRef.current = false;
      analysisSessionRef.current += 1;
      exploreSessionRef.current += 1;
      autoTriggeredRef.current = false;
      setAnalyzing(false);
      client.terminate();
      engineRef.current = null;
    };
  }, []);

  const generateReportAndPersist = useCallback(
    async (full: FullGameAnalysis, sessionId: number) => {
      const playerPlies = full.plies.filter((p) => p.color === game.playerColor);
      const blunders = playerPlies.filter(
        (p) => p.classification === "blunder"
      ).length;
      const mistakes = playerPlies.filter(
        (p) => p.classification === "mistake"
      ).length;
      const inaccuracies = playerPlies.filter(
        (p) => p.classification === "inaccuracy"
      ).length;
      const accuracyPlayer =
        game.playerColor === "w" ? full.accuracyWhite : full.accuracyBlack;
      const acplPlayer =
        game.playerColor === "w" ? full.acplWhite : full.acplBlack;
      const turningPoints = buildTurningPointsForPlayer(
        full.plies,
        game.playerColor
      );

      let generatedReport: CoachGameReport | null = null;
      try {
        const reportRes = await fetch("/api/coach/game-report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pgn: game.pgn,
            playerColor: game.playerColor,
            levelId: game.levelId ?? 1,
            result: game.result,
            accuracyPlayer,
            acplPlayer,
            blunders,
            mistakes,
            inaccuracies,
            turningPoints,
          }),
        });
        if (reportRes.ok) {
          const data = (await reportRes.json()) as { report: CoachGameReport };
          generatedReport = data.report;
        }
      } catch {
        // Keep analysis usable even if coach report endpoint fails transiently
      }

      if (!mountedRef.current || sessionId !== analysisSessionRef.current) {
        return;
      }

      if (generatedReport) {
        setReport(generatedReport);
      }

      // Persist analysis + report to Turso so subsequent visits load instantly
      try {
        const patchRes = await fetch(`/api/games/${game.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accuracyWhite: full.accuracyWhite,
            accuracyBlack: full.accuracyBlack,
            acpl: Math.round(acplPlayer),
            analysisJson: JSON.stringify(full),
            ...(generatedReport
              ? { coachReportJson: JSON.stringify(generatedReport) }
              : {}),
          }),
        });
        if (!patchRes.ok && mountedRef.current && sessionId === analysisSessionRef.current) {
          setPersistWarning("Analysis completed locally, but saving to cloud failed.");
        }
      } catch {
        if (mountedRef.current && sessionId === analysisSessionRef.current) {
          setPersistWarning("Analysis completed locally, but saving to cloud failed.");
        }
      }
    },
    [game.id, game.levelId, game.pgn, game.playerColor, game.result]
  );

  const runFullAnalysis = useCallback(
    async (forceEngine: boolean) => {
      if (timeline.moves.length === 0) return;
      const engine = engineRef.current;
      if (!engine) return;

      analysisSessionRef.current += 1;
      const sessionId = analysisSessionRef.current;
      exploreSessionRef.current += 1;
      setExploreMove(null);
      setAnalysisError(null);
      setPersistWarning(null);
      setAnalyzing(true);
      setProgress({ done: 0, total: timeline.moves.length + 1 });

      try {
        let full = forceEngine ? null : analysis;
        if (!full) {
          await engine.init();
          if (!mountedRef.current || sessionId !== analysisSessionRef.current) {
            return;
          }
          full = await engine.analyzeFullGame(game.pgn, {
            depth: 9,
            onProgress: (done, total) => {
              if (mountedRef.current && sessionId === analysisSessionRef.current) {
                setProgress({ done, total });
              }
            },
            shouldCancel: () =>
              !mountedRef.current || sessionId !== analysisSessionRef.current,
          });
          if (!mountedRef.current || sessionId !== analysisSessionRef.current) {
            return;
          }
          setAnalysis(full);
        }

        await generateReportAndPersist(full, sessionId);
      } catch {
        if (mountedRef.current && sessionId === analysisSessionRef.current) {
          setAnalysisError(
            "Stockfish analysis was interrupted. Tap Retry Analysis to run it again."
          );
        }
      } finally {
        if (mountedRef.current && sessionId === analysisSessionRef.current) {
          setAnalyzing(false);
        }
      }
    },
    [analysis, game.pgn, generateReportAndPersist, timeline.moves.length]
  );

  // Auto-run analysis on first visit if not already persisted in Turso
  useEffect(() => {
    if (autoTriggeredRef.current || timeline.moves.length === 0) return;
    if (analysis && report) {
      autoTriggeredRef.current = true;
      return;
    }
    autoTriggeredRef.current = true;
    void runFullAnalysis(!analysis);
  }, [analysis, report, runFullAnalysis, timeline.moves.length]);

  const jumpToPly = useCallback(
    (nextPly: number) => {
      const clamped = Math.max(0, Math.min(timeline.moves.length, nextPly));
      exploreSessionRef.current += 1;
      setExploreMove(null);
      setActivePly(clamped);
    },
    [timeline.moves.length]
  );

  // Keyboard navigation (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        jumpToPly(activePly - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        jumpToPly(activePly + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePly, jumpToPly]);

  // Derived board position, eval, badge, and strictly legal arrows
  const mainLineFen =
    activePly === 0
      ? timeline.startFen
      : timeline.moves[activePly - 1]?.fenAfter ?? timeline.startFen;

  const displayedFen = exploreMove ? exploreMove.afterFen : mainLineFen;
  const currentMove =
    !exploreMove && activePly > 0 ? timeline.moves[activePly - 1] ?? null : null;
  const currentAnalyzed =
    !exploreMove && activePly > 0 && analysis
      ? analysis.plies[activePly - 1] ?? null
      : null;
  const nextAnalyzed =
    !exploreMove && analysis ? analysis.plies[activePly] ?? null : null;

  const displayedEval: EngineScore = useMemo(() => {
    if (exploreMove?.evalScore) return exploreMove.evalScore;
    if (currentAnalyzed) return currentAnalyzed.evalAfter;
    if (activePly === 0 && analysis?.plies[0]) return analysis.plies[0].evalBefore;
    return { cp: 0, mate: null };
  }, [activePly, analysis, currentAnalyzed, exploreMove]);

  const displayedLastMove: [Key, Key] | undefined = exploreMove
    ? [exploreMove.from, exploreMove.to]
    : currentMove
      ? [currentMove.from, currentMove.to]
      : undefined;

  const displayedBadge: MoveBadge | null = useMemo(() => {
    if (exploreMove || !currentMove || !currentAnalyzed) return null;
    const style = BADGE_STYLE[currentAnalyzed.classification];
    return {
      square: currentMove.to,
      symbol: style.symbol,
      color: style.color,
      label: style.label,
    };
  }, [currentAnalyzed, currentMove, exploreMove]);

  const displayedArrows: BoardArrow[] = useMemo(() => {
    if (exploreMove || !showBestArrow) return [];
    const candidateUci = nextAnalyzed?.bestMoveUci ?? null;
    if (!candidateUci || !isUciLegalOnFen(displayedFen, candidateUci)) {
      return [];
    }
    return [
      {
        orig: candidateUci.slice(0, 2) as Key,
        dest: candidateUci.slice(2, 4) as Key,
        brush: "green",
      },
    ];
  }, [displayedFen, exploreMove, nextAnalyzed, showBestArrow]);

  // Interactive candidate-move exploration ("What if I played X instead?")
  const handleExploreMove = useCallback(
    async (move: BoardMoveEvent) => {
      if (analyzing) return;
      const baseFen = mainLineFen;
      const chess = new Chess(baseFen);
      let applied = null;
      try {
        applied = chess.move({
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        });
      } catch {
        return;
      }
      if (!applied) return;

      exploreSessionRef.current += 1;
      const token = exploreSessionRef.current;
      const afterFen = chess.fen();

      setExploreMove({
        baseFen,
        afterFen,
        san: applied.san,
        uci: move.uci,
        from: move.from as Key,
        to: move.to as Key,
        evalScore: null,
        evaluating: true,
      });

      const engine = engineRef.current;
      if (!engine) return;
      try {
        await engine.init();
        if (!mountedRef.current || token !== exploreSessionRef.current) return;
        const evalRes = await engine.evaluatePosition(afterFen, {
          depth: 9,
          multiPv: 1,
        });
        if (!mountedRef.current || token !== exploreSessionRef.current) return;
        setExploreMove((prev) =>
          prev
            ? {
                ...prev,
                evalScore: evalRes.score,
                evaluating: false,
              }
            : null
        );
      } catch {
        if (!mountedRef.current || token !== exploreSessionRef.current) return;
        setExploreMove((prev) => (prev ? { ...prev, evaluating: false } : null));
      }
    },
    [analyzing, mainLineFen]
  );

  // Graph scores & classifications arrays (length = N + 1)
  const graphData = useMemo(() => {
    if (!analysis || analysis.plies.length === 0) return null;
    const scores: EngineScore[] = [
      analysis.plies[0]!.evalBefore,
      ...analysis.plies.map((p) => p.evalAfter),
    ];
    const classifications: Array<MoveClassification | null> = [
      null,
      ...analysis.plies.map((p) => p.classification),
    ];
    return { scores, classifications };
  }, [analysis]);

  // Player stat summary counts
  const playerStats = useMemo(() => {
    if (!analysis) return null;
    const mine = analysis.plies.filter((p) => p.color === game.playerColor);
    return {
      accuracy:
        game.playerColor === "w"
          ? analysis.accuracyWhite
          : analysis.accuracyBlack,
      opponentAccuracy:
        game.playerColor === "w"
          ? analysis.accuracyBlack
          : analysis.accuracyWhite,
      acpl:
        game.playerColor === "w" ? analysis.acplWhite : analysis.acplBlack,
      blunders: mine.filter((p) => p.classification === "blunder").length,
      mistakes: mine.filter((p) => p.classification === "mistake").length,
      inaccuracies: mine.filter((p) => p.classification === "inaccuracy").length,
    };
  }, [analysis, game.playerColor]);

  const rematchHref =
    game.mode === "sparring" && game.levelSlug
      ? `/levels/${game.levelSlug}/sparring`
      : game.mode === "sparring"
        ? "/sparring"
        : "/play";

  const backHref = game.mode === "sparring" ? "/sparring" : "/play";

  const coachFen = exploreMove ? exploreMove.baseFen : displayedFen;
  const coachBestUci =
    analysis?.plies[activePly]?.bestMoveUci ?? null;
  const coachPvUci = analysis?.plies[activePly]?.bestPvUci ?? [];

  const currentBestSan =
    currentAnalyzed?.bestMoveUci
      ? uciLineToSan(currentAnalyzed.fenBefore, [currentAnalyzed.bestMoveUci])[0] ??
        null
      : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </Link>
          <h1 className="text-sm font-bold text-white sm:text-base">
            Post-Game Blunder Review
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-emerald-300">
            {game.mode === "sparring"
              ? "Guided Sparring"
              : game.mode === "free_play"
                ? "Free Play"
                : "Imported PGN"}{" "}
            · {game.result.toUpperCase()}
          </span>
          {timeline.moves.length > 0 && (
            <button
              type="button"
              disabled={analyzing}
              onClick={() => void runFullAnalysis(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Re-analyze</span>
            </button>
          )}
        </div>
      </div>

      {/* Stockfish Analysis Progress Bar */}
      {analyzing && (
        <div
          data-testid="analysis-progress"
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-200">
            <span className="inline-flex items-center gap-2">
              <Cpu className="h-4 w-4 animate-pulse" aria-hidden="true" />
              <span>Stockfish 19 analyzing every move in your browser...</span>
            </span>
            <span className="font-mono">
              {progress.done}/{progress.total}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-200"
              style={{
                width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {analysisError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <span>{analysisError}</span>
          <button
            type="button"
            onClick={() => void runFullAnalysis(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-rose-500 px-3 font-bold text-slate-950"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry Analysis</span>
          </button>
        </div>
      )}

      {persistWarning && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {persistWarning}
        </p>
      )}

      {/* 0-Move Game Empty State */}
      {timeline.moves.length === 0 ? (
        <section
          data-testid="review-empty-moves"
          className="mx-auto flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
        >
          <div className="flex items-center gap-2 text-emerald-300">
            <Trophy className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">
              Game Recorded (0 Moves Played)
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            This game ended before any moves were played, so there are no plies
            to grade yet. Play a rematch or import a completed PGN to see the
            full Stockfish Evaluation Graph and Coach Report Card!
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={rematchHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Play Rematch</span>
            </Link>
            <Link
              href="/play"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Import a PGN
            </Link>
          </div>
        </section>
      ) : (
        /* Main Mobile & iPad-First Review Workspace */
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(340px,450px)] lg:items-start lg:gap-5">
          {/* Left/Top: Board + Adaptive EvalBar + Stepper + EvalGraph */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center gap-2 lg:flex-row lg:items-stretch lg:justify-center">
              <div className="w-full max-w-[min(100%,40dvh)] lg:hidden">
                <EvalBar
                  score={displayedEval}
                  orientation="horizontal"
                  flipped={orientation === "black"}
                />
              </div>

              <div className="hidden lg:flex lg:h-[min(540px,70dvh)]">
                <EvalBar
                  score={displayedEval}
                  orientation="vertical"
                  flipped={orientation === "black"}
                />
              </div>

              <div className="w-full max-w-[min(100%,40dvh)] lg:max-w-[540px]">
                <ChessBoard
                  fen={displayedFen}
                  orientation={orientation}
                  interactive={!analyzing && !exploreMove}
                  allowedColor="both"
                  lastMove={displayedLastMove}
                  arrows={displayedArrows}
                  moveBadge={displayedBadge}
                  showDrawToggle={false}
                  onMove={handleExploreMove}
                />
              </div>
            </div>

            {/* Above-the-Fold Primary Navigation & Arrow Controls */}
            <div
              data-testid="review-primary-controls"
              className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-2.5"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Jump to start"
                  disabled={activePly === 0 && !exploreMove}
                  onClick={() => jumpToPly(0)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronFirst className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Previous move"
                  data-testid="review-prev-button"
                  disabled={activePly === 0 && !exploreMove}
                  onClick={() => jumpToPly(exploreMove ? activePly : activePly - 1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span
                  data-testid="review-ply-indicator"
                  className="min-w-16 text-center font-mono text-xs font-semibold text-slate-200"
                >
                  {activePly}/{timeline.moves.length}
                </span>
                <button
                  type="button"
                  aria-label="Next move"
                  data-testid="review-next-button"
                  disabled={activePly >= timeline.moves.length && !exploreMove}
                  onClick={() => jumpToPly(activePly + 1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Jump to end"
                  disabled={activePly >= timeline.moves.length && !exploreMove}
                  onClick={() => jumpToPly(timeline.moves.length)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronLast className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="review-best-arrow-toggle"
                  aria-pressed={showBestArrow}
                  onClick={() => setShowBestArrow((v) => !v)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    showBestArrow
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-800 text-slate-300"
                  }`}
                >
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  <span>Best Arrow</span>
                </button>

                <button
                  type="button"
                  aria-label="Flip board"
                  onClick={() =>
                    setOrientation((o) => (o === "white" ? "black" : "white"))
                  }
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Active Move Quality / Candidate Exploration Strip */}
            {exploreMove ? (
              <div
                data-testid="review-explore-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs text-sky-100"
              >
                <div>
                  <span className="font-bold">Testing alternative: </span>
                  <span className="font-mono font-bold">{exploreMove.san}</span>
                  <span className="ml-2 text-sky-200">
                    {exploreMove.evaluating
                      ? "(evaluating with Stockfish...)"
                      : exploreMove.evalScore
                        ? `(Eval: ${formatEvalScore(exploreMove.evalScore)})`
                        : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    exploreSessionRef.current += 1;
                    setExploreMove(null);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 font-semibold text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Game Line</span>
                </button>
              </div>
            ) : currentMove && currentAnalyzed ? (
              <div
                data-testid="review-move-summary"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-white">
                    {currentMove.moveNumber}
                    {currentMove.color === "w" ? "." : "..."} {currentMove.san}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                      BADGE_STYLE[currentAnalyzed.classification].pill
                    }`}
                  >
                    {BADGE_STYLE[currentAnalyzed.classification].symbol}{" "}
                    {BADGE_STYLE[currentAnalyzed.classification].label}
                  </span>
                  <span className="font-mono text-slate-400">
                    {formatEvalScore(currentAnalyzed.evalBefore)} →{" "}
                    {formatEvalScore(currentAnalyzed.evalAfter)}
                  </span>
                </div>

                {(currentAnalyzed.classification === "blunder" ||
                  currentAnalyzed.classification === "mistake" ||
                  currentAnalyzed.classification === "inaccuracy") &&
                  currentBestSan && (
                    <button
                      type="button"
                      data-testid="review-preview-best-button"
                      onClick={() => {
                        setShowBestArrow(true);
                        jumpToPly(activePly - 1);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview Best ({currentBestSan})</span>
                    </button>
                  )}
              </div>
            ) : null}

            {/* Interactive SVG Evaluation Graph */}
            {graphData && (
              <EvalGraph
                scores={graphData.scores}
                classifications={graphData.classifications}
                activePly={activePly}
                onSelectPly={jumpToPly}
              />
            )}

            {/* Interactive Move List */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <span>Move List</span>
                <span>Tap any move to inspect</span>
              </div>
              <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                {timeline.moves.map((m, idx) => {
                  const plyAnalysis = analysis?.plies[idx] ?? null;
                  const isActive = !exploreMove && activePly === m.ply;
                  const badge = plyAnalysis
                    ? BADGE_STYLE[plyAnalysis.classification]
                    : null;
                  return (
                    <button
                      key={`ply-${m.ply}`}
                      type="button"
                      data-testid={`move-list-ply-${m.ply}`}
                      onClick={() => jumpToPly(m.ply)}
                      className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-2.5 font-mono text-xs transition ${
                        isActive
                          ? "border-emerald-400 bg-emerald-500/20 font-bold text-white"
                          : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      {m.color === "w" && (
                        <span className="text-slate-500">{m.moveNumber}.</span>
                      )}
                      <span>{m.san}</span>
                      {badge &&
                        (plyAnalysis?.classification === "blunder" ||
                          plyAnalysis?.classification === "mistake" ||
                          plyAnalysis?.classification === "inaccuracy" ||
                          plyAnalysis?.classification === "best") && (
                          <span
                            className="text-[11px] font-bold"
                            style={{ color: badge.color }}
                          >
                            {badge.symbol}
                          </span>
                        )}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right/Bottom: Coach Report Card + Interactive Ask Why? Coach */}
          <div className="flex flex-col gap-3">
            {/* Coach Report Card */}
            <section
              data-testid="coach-report-card"
              className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-white">
                    Coach Report Card
                  </h2>
                </div>
                <Link
                  href={rematchHref}
                  data-testid="review-rematch-link"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rematch</span>
                </Link>
              </div>

              {/* Accuracy & Blunder Count Grid */}
              {playerStats ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                    <p className="text-[11px] text-slate-400">Your Accuracy</p>
                    <p
                      data-testid="review-player-accuracy"
                      className="mt-0.5 text-lg font-extrabold text-emerald-300"
                    >
                      {Math.round(playerStats.accuracy)}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                    <p className="text-[11px] text-slate-400">Avg CP Loss</p>
                    <p className="mt-0.5 text-lg font-extrabold text-slate-100">
                      {Math.round(playerStats.acpl)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                    <p className="text-[11px] text-slate-400">Blunders</p>
                    <p
                      data-testid="review-blunder-count"
                      className="mt-0.5 text-lg font-extrabold text-rose-400"
                    >
                      {playerStats.blunders}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                    <p className="text-[11px] text-slate-400">Mistakes / ?!</p>
                    <p className="mt-0.5 text-lg font-extrabold text-amber-300">
                      {playerStats.mistakes} / {playerStats.inaccuracies}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  {analyzing
                    ? "Computing accuracy, ACPL, and key turning points..."
                    : "Tap Re-analyze above to generate your full report card."}
                </p>
              )}

              {/* Grounded Narrative Report */}
              {report && (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <p className="text-xs font-bold text-emerald-200">
                      {report.headline}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {report.overallSummary}
                    </p>
                  </div>

                  {/* Strengths & Improvements */}
                  {report.strengths.length > 0 && (
                    <div>
                      <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>What You Did Well</span>
                      </h3>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {report.strengths.map((s, idx) => (
                          <li key={`str-${idx}`} className="leading-relaxed">
                            • {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {report.improvements.length > 0 && (
                    <div data-testid="review-improvements-list">
                      <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Top Suggestions for Improvement</span>
                      </h3>
                      <ul className="space-y-1 text-xs text-slate-200">
                        {report.improvements.map((imp, idx) => (
                          <li key={`imp-${idx}`} className="leading-relaxed">
                            • {imp}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Clickable Turning Points */}
                  {report.turningPointNotes.length > 0 && (
                    <div
                      data-testid="turning-points-list"
                      className="flex flex-col gap-2"
                    >
                      <h3 className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                        <AlertTriangle
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Key Turning Points (Tap to Inspect)</span>
                      </h3>
                      {report.turningPointNotes.map((tp) => (
                        <div
                          key={`tp-${tp.ply}`}
                          className="flex flex-col gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <button
                              type="button"
                              data-testid={`turning-point-${tp.ply}`}
                              onClick={() => jumpToPly(tp.ply)}
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 font-mono font-bold text-rose-200 hover:bg-slate-800"
                            >
                              <span>
                                Move {tp.moveNumber}: {tp.playedSan}
                              </span>
                            </button>
                            {tp.bestMoveSan && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowBestArrow(true);
                                  jumpToPly(tp.ply - 1);
                                }}
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                              >
                                <Lightbulb
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Best: {tp.bestMoveSan}</span>
                              </button>
                            )}
                          </div>
                          <p className="leading-relaxed text-slate-300">
                            {tp.commentary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 1-Click Recommended Next Study Links */}
                  {report.recommendedStudy.length > 0 && (
                    <div
                      data-testid="recommended-study-list"
                      className="flex flex-col gap-2 border-t border-slate-800 pt-3"
                    >
                      <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                        Recommended Next Study
                      </h3>
                      {report.recommendedStudy.map((item) => (
                        <Link
                          key={`${item.kind}-${item.id}`}
                          href={item.href}
                          data-testid={`study-link-${item.kind}`}
                          className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs transition hover:border-emerald-500/50 hover:bg-slate-900"
                        >
                          <div className="flex items-start gap-2">
                            {item.kind === "lesson" ? (
                              <BookOpen
                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <Puzzle
                                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                                aria-hidden="true"
                              />
                            )}
                            <div>
                              <p className="font-bold text-slate-100">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {item.reason}
                              </p>
                            </div>
                          </div>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-slate-500"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Interactive "Ask Why?" Coach Panel */}
            <CoachPanel
              key={`review-${game.id}-${activePly}-${exploreMove?.san ?? "line"}`}
              fen={coachFen}
              levelId={game.levelId ?? 1}
              contextType="game_review"
              contextId={`${game.id}-p${activePly}`}
              bestMoveUci={coachBestUci}
              pvUci={coachPvUci}
              candidateMoveSan={exploreMove?.san ?? null}
              candidateEvalCp={exploreMove?.evalScore?.cp ?? null}
              candidateMate={exploreMove?.evalScore?.mate ?? null}
              reviewMoveContext={
                !exploreMove && currentAnalyzed
                  ? {
                      fenBefore: currentAnalyzed.fenBefore,
                      playedSan: currentAnalyzed.san,
                      bestMoveUci: currentAnalyzed.bestMoveUci,
                      pvUci: currentAnalyzed.bestPvUci,
                      evalAfterCp: currentAnalyzed.evalAfter.cp,
                      mateAfter: currentAnalyzed.evalAfter.mate,
                    }
                  : null
              }
              compact={true}
            />
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import type { Key } from "@lichess-org/chessground/types";
import { Chess, type Square } from "chess.js";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChessBoard,
  type BoardArrow,
  type BoardMoveEvent,
} from "@/components/board/ChessBoard";
import { CoachPanel } from "@/components/coach/CoachPanel";
import type {
  LevelProgressSummary,
  PuzzleQueueItem,
} from "@/lib/curriculum-progress";

interface PuzzleTrainerProps {
  initialPuzzles: PuzzleQueueItem[];
  levels: LevelProgressSummary[];
  activeLevel?: LevelProgressSummary;
}

function formatMotif(motif: string): string {
  return motif
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function applyUciMove(fen: string, uci: string): {
  fen: string;
  from: Key;
  to: Key;
  san: string;
} | null {
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2) as Square;
    const to = uci.slice(2, 4) as Square;
    const promotion = uci.length >= 5 ? (uci[4] as "q" | "r" | "b" | "n") : undefined;
    const res = chess.move({ from, to, promotion });
    if (!res) return null;
    return {
      fen: chess.fen(),
      from: from as Key,
      to: to as Key,
      san: res.san,
    };
  } catch {
    return null;
  }
}

export function PuzzleTrainer({
  initialPuzzles,
  levels,
  activeLevel,
}: PuzzleTrainerProps) {
  const [queue, setQueue] = useState<PuzzleQueueItem[]>(initialPuzzles);
  const [selectedLevelId, setSelectedLevelId] = useState<number | "all">(
    activeLevel ? activeLevel.id : "all"
  );
  const [index, setIndex] = useState(0);
  const [ply, setPly] = useState(0);
  const [boardFen, setBoardFen] = useState(
    initialPuzzles[0]?.fen ??
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
  );
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [status, setStatus] = useState<"solving" | "solved" | "failed">(
    "solving"
  );
  const [hintTier, setHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [totalHintsUsed, setTotalHintsUsed] = useState(0);
  const [wrongMoves, setWrongMoves] = useState(0);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error" | "hint";
    text: string;
  } | null>(null);
  const [srsSummary, setSrsSummary] = useState<{
    intervalDays: number;
    repetitions: number;
    estimatedElo: number;
  } | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [boardResetNonce, setBoardResetNonce] = useState(0);

  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const puzzle = queue[index] ?? null;

  const clearPendingTimer = useCallback(() => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingTimer();
  }, [clearPendingTimer]);

  const loadPuzzleAt = useCallback(
    (nextIndex: number, sourceQueue: PuzzleQueueItem[] = queue) => {
      clearPendingTimer();
      const target = sourceQueue[nextIndex];
      setIndex(nextIndex);
      setPly(0);
      setStatus("solving");
      setHintTier(0);
      setTotalHintsUsed(0);
      setWrongMoves(0);
      setFeedback(null);
      setSrsSummary(null);
      setLastMove(undefined);
      if (target) {
        setBoardFen(target.fen);
      }
    },
    [clearPendingTimer, queue]
  );

  const handleFilterLevel = useCallback(
    async (levelId: number | "all") => {
      setSelectedLevelId(levelId);
      setLoadingQueue(true);
      clearPendingTimer();
      try {
        const query =
          levelId === "all" ? "?mode=due" : `?levelId=${levelId}&mode=level`;
        const res = await fetch(`/api/puzzles${query}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { puzzles: PuzzleQueueItem[] };
        setQueue(data.puzzles);
        loadPuzzleAt(0, data.puzzles);
      } finally {
        setLoadingQueue(false);
      }
    },
    [clearPendingTimer, loadPuzzleAt]
  );

  const persistAttempt = useCallback(
    async (
      puzzleId: string,
      solved: boolean,
      hintsUsed: number,
      wrongCount: number
    ) => {
      try {
        const res = await fetch(
          `/api/puzzles/${encodeURIComponent(puzzleId)}/attempt`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              solved,
              hintsUsed,
              wrongMoves: wrongCount,
            }),
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          srs: { intervalDays: number; repetitions: number };
          estimatedElo: number;
        };
        setSrsSummary({
          intervalDays: data.srs.intervalDays,
          repetitions: data.srs.repetitions,
          estimatedElo: data.estimatedElo,
        });
        window.dispatchEvent(new Event("chess-tutor:stats-updated"));
      } catch {
        // ignore network errors cleanly
      }
    },
    []
  );

  const handleMove = useCallback(
    (move: BoardMoveEvent) => {
      if (!puzzle || status !== "solving") return;
      const expectedUci = puzzle.solutionMoves[ply];
      if (!expectedUci) return;

      const isMatch = move.uci.toLowerCase() === expectedUci.toLowerCase();

      if (!isMatch) {
        const nextWrong = wrongMoves + 1;
        setWrongMoves(nextWrong);
        setFeedback({
          kind: "error",
          text: `${move.san} is not the sharpest move here. Check checks, captures, and threats — or tap Hint!`,
        });
        // Snap board back cleanly
        setBoardResetNonce((n) => n + 1);
        return;
      }

      // Player found the right move for this ply!
      setBoardFen(move.fen);
      setLastMove([move.from as Key, move.to as Key]);

      const nextPly = ply + 1;
      if (nextPly >= puzzle.solutionMoves.length) {
        // Puzzle completely solved!
        setStatus("solved");
        setPly(nextPly);
        setFeedback({
          kind: "success",
          text: `Solved with ${move.san}! ${puzzle.explanation}`,
        });
        void persistAttempt(puzzle.id, true, totalHintsUsed, wrongMoves);
        return;
      }

      // Multi-move puzzle: play opponent's forced reply automatically
      setFeedback({
        kind: "success",
        text: `Great move (${move.san})! Keep calculating the follow-up...`,
      });
      setPly(nextPly);

      const replyUci = puzzle.solutionMoves[nextPly];
      clearPendingTimer();
      replyTimerRef.current = setTimeout(() => {
        const applied = applyUciMove(move.fen, replyUci);
        if (applied) {
          setBoardFen(applied.fen);
          setLastMove([applied.from, applied.to]);
          setPly(nextPly + 1);
          setHintTier(0);
        }
      }, 260);
    },
    [
      clearPendingTimer,
      persistAttempt,
      ply,
      puzzle,
      status,
      totalHintsUsed,
      wrongMoves,
    ]
  );

  const handleHint = useCallback(() => {
    if (!puzzle || status !== "solving") return;
    const nextTier = Math.min(3, hintTier + 1) as 1 | 2 | 3;
    if (nextTier > hintTier) {
      setTotalHintsUsed((prev) => prev + 1);
    }
    setHintTier(nextTier);

    const expectedUci = puzzle.solutionMoves[ply] ?? puzzle.solutionMoves[0];
    const fromSq = expectedUci?.slice(0, 2) ?? "";

    if (nextTier === 1) {
      const motifsLabel = puzzle.motifs.map(formatMotif).join(" · ");
      setFeedback({
        kind: "hint",
        text: `Hint 1 (Motif): Look for ${motifsLabel}.`,
      });
    } else if (nextTier === 2) {
      setFeedback({
        kind: "hint",
        text: `Hint 2 (Piece): Look closely at your piece on ${fromSq}.`,
      });
    } else {
      setFeedback({
        kind: "hint",
        text: `Hint 3 (Move): Follow the green arrow on the board (${expectedUci.slice(0, 2)} → ${expectedUci.slice(2, 4)}).`,
      });
    }
  }, [hintTier, ply, puzzle, status]);

  const handleRevealSolution = useCallback(() => {
    if (!puzzle || status !== "solving") return;
    clearPendingTimer();

    // Play out the remaining solution moves so the learner sees the winning line
    let currentFen = boardFen;
    let finalLastMove = lastMove;
    const sanLine: string[] = [];
    for (let i = ply; i < puzzle.solutionMoves.length; i++) {
      const applied = applyUciMove(currentFen, puzzle.solutionMoves[i]);
      if (!applied) break;
      currentFen = applied.fen;
      finalLastMove = [applied.from, applied.to];
      sanLine.push(applied.san);
    }

    setBoardFen(currentFen);
    setLastMove(finalLastMove);
    setStatus("failed");
    setFeedback({
      kind: "hint",
      text: `Solution: ${sanLine.join(" ")}. ${puzzle.explanation}`,
    });
    void persistAttempt(
      puzzle.id,
      false,
      Math.max(totalHintsUsed, 3),
      wrongMoves + 1
    );
  }, [
    boardFen,
    clearPendingTimer,
    lastMove,
    persistAttempt,
    ply,
    puzzle,
    status,
    totalHintsUsed,
    wrongMoves,
  ]);

  const orientation = useMemo<"white" | "black">(() => {
    if (!puzzle) return "white";
    try {
      return new Chess(puzzle.fen).turn() === "w" ? "white" : "black";
    } catch {
      return "white";
    }
  }, [puzzle]);

  const hintArrows = useMemo<BoardArrow[]>(() => {
    if (!puzzle || status !== "solving" || hintTier < 2) return [];
    const expectedUci = puzzle.solutionMoves[ply];
    if (!expectedUci || expectedUci.length < 4) return [];
    const orig = expectedUci.slice(0, 2) as Key;
    const dest = expectedUci.slice(2, 4) as Key;
    if (hintTier === 2) {
      return [{ orig, brush: "yellow" }];
    }
    return [{ orig, dest, brush: "green" }];
  }, [hintTier, ply, puzzle, status]);

  const sideToMoveLabel = orientation === "white" ? "White to move" : "Black to move";

  if (!puzzle) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <Trophy className="h-8 w-8 text-emerald-400" aria-hidden="true" />
        <h1 className="text-xl font-bold text-white">No Puzzles Found</h1>
        <p className="text-sm text-slate-300">
          Try selecting another unlocked level from the roadmap.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-500 px-5 text-sm font-bold text-slate-950"
        >
          Back to Roadmap
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {/* Top Breadcrumb & Level Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {activeLevel ? (
          <Link
            href={`/levels/${activeLevel.slug}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Level {activeLevel.orderIndex} Hub</span>
          </Link>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleFilterLevel("all")}
              className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                selectedLevelId === "all"
                  ? "bg-emerald-500 text-slate-950"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              Adaptive Queue
            </button>
            {levels
              .filter((l) => l.unlocked)
              .map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => void handleFilterLevel(l.id)}
                  className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                    selectedLevelId === l.id
                      ? "bg-emerald-500 text-slate-950"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  L{l.orderIndex}
                </button>
              ))}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs">
          <span
            data-testid="puzzle-counter"
            className="rounded-full bg-slate-800 px-2.5 py-1 font-semibold text-slate-200"
          >
            Puzzle {index + 1} / {queue.length}
          </span>
          <span className="rounded-full bg-sky-500/15 px-2.5 py-1 font-semibold text-sky-300">
            Rating {puzzle.rating}
          </span>
        </div>
      </div>

      {/* Responsive Split Layout: Mobile Stacked / iPad Landscape & Desktop 2-Col */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,540px)_1fr] lg:items-start lg:gap-6">
        <div className="mx-auto w-full max-w-[min(100%,40dvh)] sm:max-w-[min(100%,48dvh)] lg:max-w-none">
          <ChessBoard
            fen={boardFen}
            orientation={orientation}
            interactive={status === "solving" && !loadingQueue}
            allowedColor={orientation}
            lastMove={lastMove}
            arrows={hintArrows}
            showDrawToggle={true}
            resetNonce={boardResetNonce}
            onMove={handleMove}
          />
        </div>

        <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 sm:gap-3 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-white">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  orientation === "white"
                    ? "bg-white ring-1 ring-slate-400"
                    : "bg-slate-950 ring-1 ring-slate-400"
                }`}
                aria-hidden="true"
              />
              {sideToMoveLabel}
            </span>

            {puzzle.srs.isDue ? (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                SM-2 Review Due
              </span>
            ) : puzzle.srs.lastResult === "solved" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Mastered (Interval: {puzzle.srs.intervalDays}d)
              </span>
            ) : (
              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                Level {puzzle.levelId}
              </span>
            )}
          </div>

          <h1
            data-testid="puzzle-title"
            className="text-base font-bold leading-snug text-white sm:text-xl"
          >
            {puzzle.title}
          </h1>

          {/* Above-the-Fold Touch Controls (>= 44px) */}
          <div className="flex flex-wrap items-center gap-2">
            {status === "solving" ? (
              <>
                <button
                  type="button"
                  data-testid="puzzle-hint-button"
                  onClick={handleHint}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
                >
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {hintTier === 0
                      ? "Hint (1/3)"
                      : hintTier === 1
                        ? "Piece Hint (2/3)"
                        : "Show Arrow (3/3)"}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="puzzle-reveal-button"
                  onClick={handleRevealSolution}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>Reveal Solution</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => loadPuzzleAt(index)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>

                <button
                  type="button"
                  data-testid="puzzle-next-button"
                  onClick={() => loadPuzzleAt((index + 1) % queue.length)}
                  className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.98]"
                >
                  <span>Next Puzzle</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <p className="text-sm text-slate-300">
            Find the winning move for {orientation}.{" "}
            {puzzle.solutionMoves.length > 1
              ? `This is a ${Math.ceil(puzzle.solutionMoves.length / 2)}-move tactical sequence.`
              : "Spot the decisive single move."}
          </p>

          {/* Motif Chips (shown after Hint 1 or completion) */}
          {(hintTier >= 1 || status !== "solving") && (
            <div className="flex flex-wrap gap-1.5">
              {puzzle.motifs.map((motif) => (
                <span
                  key={motif}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
                >
                  {formatMotif(motif)}
                </span>
              ))}
            </div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              role="status"
              data-testid="puzzle-feedback"
              className={`rounded-xl border p-3 text-sm ${
                feedback.kind === "success"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : feedback.kind === "error"
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-200"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* SM-2 Scheduling Confirmation */}
          {srsSummary && (
            <div
              data-testid="puzzle-srs-summary"
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs text-slate-300"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                Next SM-2 review in{" "}
                <strong className="text-white">
                  {srsSummary.intervalDays} day
                  {srsSummary.intervalDays === 1 ? "" : "s"}
                </strong>
              </span>
              <span className="font-semibold text-emerald-300">
                Elo {srsSummary.estimatedElo}
              </span>
            </div>
          )}
        </section>

        <CoachPanel
          key={puzzle.id}
          fen={boardFen}
          levelId={puzzle.levelId}
          contextType="puzzle"
          contextId={puzzle.id}
          bestMoveUci={puzzle.solutionMoves[ply] ?? puzzle.solutionMoves[0] ?? null}
          pvUci={puzzle.solutionMoves.slice(ply)}
          onAnswerReceived={() => {
            if (status === "solving") {
              setTotalHintsUsed((prev) => prev + 1);
            }
          }}
          compact={true}
        />
        </div>
      </div>
    </div>
  );
}

"use client";

import type { Key } from "@lichess-org/chessground/types";
import { Chess, type Square } from "chess.js";
import {
  ChevronRight,
  Cpu,
  Flag,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Swords,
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
import {
  classifyMove,
  type EngineScore,
  type MoveClassification,
} from "@/lib/chess/eval-utils";
import type { LevelProgressSummary } from "@/lib/curriculum-progress";
import { StockfishBrowserClient } from "@/lib/engine/stockfish-client";

interface SparringArenaProps {
  levels: LevelProgressSummary[];
  initialLevelId: number;
}

const BADGE_MAP: Record<
  MoveClassification,
  { symbol: string; color: string; label: string }
> = {
  best: { symbol: "★", color: "#10b981", label: "Best Move" },
  excellent: { symbol: "!", color: "#22c55e", label: "Excellent" },
  good: { symbol: "✓", color: "#38bdf8", label: "Good" },
  inaccuracy: { symbol: "?!", color: "#eab308", label: "Inaccuracy" },
  mistake: { symbol: "?", color: "#f97316", label: "Mistake" },
  blunder: { symbol: "??", color: "#ef4444", label: "Blunder" },
};

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function SparringArena({ levels, initialLevelId }: SparringArenaProps) {
  const unlockedLevels = useMemo(
    () => levels.filter((l) => l.unlocked),
    [levels]
  );

  const [selectedLevelId, setSelectedLevelId] = useState(
    unlockedLevels.some((l) => l.id === initialLevelId)
      ? initialLevelId
      : unlockedLevels[0]?.id ?? 1
  );
  const [presetIndex, setPresetIndex] = useState(0);
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");

  const activeLevel = useMemo(
    () =>
      unlockedLevels.find((l) => l.id === selectedLevelId) ??
      unlockedLevels[0] ??
      levels[0]!,
    [levels, selectedLevelId, unlockedLevels]
  );

  const activePreset =
    activeLevel.sparringConfig.thematicPositions[presetIndex] ??
    activeLevel.sparringConfig.thematicPositions[0] ?? {
      name: "Standard Opening",
      fen: START_FEN,
      playerColor: "w" as const,
      focus: activeLevel.sparringConfig.coachFocus,
    };

  const chessRef = useRef<Chess>(new Chess(activePreset.fen));
  const engineRef = useRef<StockfishBrowserClient | null>(null);
  const gameSessionRef = useRef(0);
  const evaluatedInitialSessionRef = useRef(-1);

  const [fen, setFen] = useState(activePreset.fen);
  const [historySans, setHistorySans] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [evalScore, setEvalScore] = useState<EngineScore>({
    cp: 20,
    mate: null,
  });
  const [bestMoveUci, setBestMoveUci] = useState<string | null>(null);
  const [bestPvUci, setBestPvUci] = useState<string[]>([]);
  const [hintArrow, setHintArrow] = useState<BoardArrow[]>([]);
  const [moveBadge, setMoveBadge] = useState<MoveBadge | null>(null);
  const [engineStatus, setEngineStatus] = useState<
    "loading" | "ready" | "thinking" | "error"
  >("loading");
  const [gameResult, setGameResult] = useState<
    "in_progress" | "win" | "loss" | "draw"
  >("in_progress");
  const [resultReason, setResultReason] = useState<string | null>(null);
  const [savedGameId, setSavedGameId] = useState<string | null>(null);
  const [savingGame, setSavingGame] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [coachSessionKey, setCoachSessionKey] = useState(0);
  const [pendingSavePayload, setPendingSavePayload] = useState<{
    finalResult: "win" | "loss" | "draw";
    pgnText: string;
    levelId: number;
    color: "w" | "b";
    botElo: number;
  } | null>(null);
  const [coachNote, setCoachNote] = useState<{
    kind: "info" | "success" | "warning" | "error";
    title: string;
    body: string;
    showTakeBack?: boolean;
    showBestArrow?: boolean;
    retryBestMoveUci?: string | null;
  } | null>({
    kind: "info",
    title: `Level ${activeLevel.orderIndex} Sparring (${activeLevel.sparringConfig.targetElo} Elo)`,
    body: `Focus: ${activePreset.focus} Win this game to clear the sparring Mastery Gate!`,
  });

  // Boot Stockfish 19 WASM Web Worker once on mount
  useEffect(() => {
    const client = new StockfishBrowserClient();
    engineRef.current = client;
    let cancelled = false;

    client
      .init()
      .then(() => {
        if (!cancelled) setEngineStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setEngineStatus("error");
      });

    return () => {
      cancelled = true;
      client.terminate();
      engineRef.current = null;
    };
  }, []);

  const persistCompletedGame = useCallback(
    async (
      finalResult: "win" | "loss" | "draw",
      pgnText: string,
      levelId: number,
      color: "w" | "b",
      botElo: number
    ) => {
      const sessionId = gameSessionRef.current;
      const payload = { finalResult, pgnText, levelId, color, botElo };
      setPendingSavePayload(payload);
      setSaveError(null);
      setSavingGame(true);
      try {
        const res = await fetch("/api/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "sparring",
            levelId,
            playerColor: color,
            botElo,
            pgn: pgnText || "*",
            result: finalResult,
          }),
        });
        if (!res.ok) {
          if (sessionId === gameSessionRef.current) {
            setSaveError("Could not save game. Check your connection and retry.");
          }
          return;
        }
        const data = (await res.json()) as { id: string };
        window.dispatchEvent(new Event("chess-tutor:stats-updated"));
        if (sessionId === gameSessionRef.current) {
          setSavedGameId(data.id);
          setSaveError(null);
          setPendingSavePayload(null);
        }
      } catch {
        if (sessionId === gameSessionRef.current) {
          setSaveError("Could not save game. Check your connection and retry.");
        }
      } finally {
        if (sessionId === gameSessionRef.current) {
          setSavingGame(false);
        }
      }
    },
    []
  );

  const checkTerminalAndSave = useCallback(
    (chess: Chess, color: "w" | "b", levelId: number, botElo: number): boolean => {
      if (!chess.isGameOver()) return false;

      let outcome: "win" | "loss" | "draw" = "draw";
      let reason = "Draw";

      if (chess.isCheckmate()) {
        // Side to move is checkmated
        const loser = chess.turn();
        outcome = loser === color ? "loss" : "win";
        reason = outcome === "win" ? "Checkmate! You beat the bot!" : "Checkmated by the bot.";
      } else if (chess.isStalemate()) {
        reason = "Draw by stalemate.";
      } else if (chess.isThreefoldRepetition()) {
        reason = "Draw by threefold repetition.";
      } else if (chess.isInsufficientMaterial()) {
        reason = "Draw by insufficient material.";
      } else {
        reason = "Draw by 50-move rule.";
      }

      setGameResult(outcome);
      setResultReason(reason);
      setHintArrow([]);
      setCoachNote(null);
      setEngineStatus("ready");
      void persistCompletedGame(outcome, chess.pgn(), levelId, color, botElo);
      return true;
    },
    [persistCompletedGame]
  );

  const triggerBotReply = useCallback(
    async (
      sessionId: number,
      color: "w" | "b",
      levelId: number,
      targetElo: number
    ) => {
      const engine = engineRef.current;
      const chess = chessRef.current;
      if (!engine || chess.isGameOver() || chess.turn() === color) return;

      setEngineStatus("thinking");
      try {
        let botUci: string | null = null;
        try {
          botUci = await engine.getCalibratedBotMove(chess.fen(), targetElo);
        } catch {
          botUci = null;
        }
        if (sessionId !== gameSessionRef.current) return;

        let moved = null;
        if (botUci && botUci.length >= 4) {
          const from = botUci.slice(0, 2) as Square;
          const to = botUci.slice(2, 4) as Square;
          const promotion =
            botUci.length >= 5
              ? (botUci[4] as "q" | "r" | "b" | "n")
              : undefined;
          try {
            moved = chess.move({ from, to, promotion });
          } catch {
            moved = null;
          }
        }
        if (!moved) {
          const legal = chess.moves({ verbose: true });
          if (legal[0]) moved = chess.move(legal[0]);
        }

        if (moved) {
          setFen(chess.fen());
          setHistorySans(chess.history());
          setLastMove([moved.from as Key, moved.to as Key]);
          setHintArrow([]);

          if (!checkTerminalAndSave(chess, color, levelId, targetElo)) {
            const evalRes = await engine.evaluatePosition(chess.fen(), {
              depth: 8,
              multiPv: 1,
            });
            if (sessionId !== gameSessionRef.current) return;
            const top = evalRes.lines[0];
            if (top) {
              setEvalScore(top.score);
              setBestMoveUci(evalRes.bestMove ?? top.pv[0] ?? null);
              setBestPvUci(top.pv);
            }
          }
        }
      } catch {
        // fallback cleanly without crashing UI
      } finally {
        if (sessionId === gameSessionRef.current) {
          setEngineStatus("ready");
        }
      }
    },
    [checkTerminalAndSave]
  );

  const evaluatePositionForSession = useCallback(
    (sessionId: number, targetFen: string) => {
      const engine = engineRef.current;
      if (!engine) {
        if (sessionId === gameSessionRef.current) {
          setEngineStatus("ready");
        }
        return;
      }
      setEngineStatus("thinking");
      void engine
        .evaluatePosition(targetFen, { depth: 8, multiPv: 1 })
        .then((evalRes) => {
          if (sessionId !== gameSessionRef.current) return;
          const top = evalRes.lines[0];
          if (top) {
            setEvalScore(top.score);
            setBestMoveUci(evalRes.bestMove ?? top.pv[0] ?? null);
            setBestPvUci(top.pv);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (sessionId === gameSessionRef.current) {
            setEngineStatus("ready");
          }
        });
    },
    []
  );

  const startNewGame = useCallback(
    (
      nextLevel: LevelProgressSummary,
      nextPresetIdx: number,
      nextColor: "w" | "b"
    ) => {
      gameSessionRef.current += 1;
      const sessionId = gameSessionRef.current;
      const preset =
        nextLevel.sparringConfig.thematicPositions[nextPresetIdx] ??
        nextLevel.sparringConfig.thematicPositions[0] ?? {
          name: "Standard Opening",
          fen: START_FEN,
          playerColor: "w" as const,
          focus: nextLevel.sparringConfig.coachFocus,
        };

      const fresh = new Chess(preset.fen);
      chessRef.current = fresh;
      const freshFen = fresh.fen();
      setFen(freshFen);
      setHistorySans([]);
      setLastMove(undefined);
      setHintArrow([]);
      setMoveBadge(null);
      setBestMoveUci(null);
      setBestPvUci([]);
      setEvalScore({ cp: 0, mate: null });
      setGameResult("in_progress");
      setResultReason(null);
      setSavedGameId(null);
      setSavingGame(false);
      setSaveError(null);
      setPendingSavePayload(null);
      setCoachSessionKey((prev) => prev + 1);
      setCoachNote({
        kind: "info",
        title: `Level ${nextLevel.orderIndex} Sparring (${nextLevel.sparringConfig.targetElo} Elo)`,
        body: `Focus: ${preset.focus} Win this game to clear the sparring Mastery Gate!`,
      });

      if (!engineRef.current) return;

      evaluatedInitialSessionRef.current = sessionId;
      if (fresh.turn() !== nextColor) {
        void triggerBotReply(
          sessionId,
          nextColor,
          nextLevel.id,
          nextLevel.sparringConfig.targetElo
        );
      } else {
        evaluatePositionForSession(sessionId, freshFen);
      }
    },
    [evaluatePositionForSession, triggerBotReply]
  );

  // When engine finishes initial boot at move 0, either play bot opening or evaluate starting FEN once per session
  useEffect(() => {
    const sessionId = gameSessionRef.current;
    if (
      engineStatus !== "ready" ||
      gameResult !== "in_progress" ||
      historySans.length !== 0 ||
      evaluatedInitialSessionRef.current === sessionId
    ) {
      return;
    }

    evaluatedInitialSessionRef.current = sessionId;
    if (chessRef.current.turn() !== playerColor) {
      void triggerBotReply(
        sessionId,
        playerColor,
        activeLevel.id,
        activeLevel.sparringConfig.targetElo
      );
    } else {
      evaluatePositionForSession(sessionId, chessRef.current.fen());
    }
  }, [
    activeLevel.id,
    activeLevel.sparringConfig.targetElo,
    engineStatus,
    evaluatePositionForSession,
    gameResult,
    historySans.length,
    playerColor,
    triggerBotReply,
  ]);

  const handlePlayerMove = useCallback(
    async (move: BoardMoveEvent) => {
      if (gameResult !== "in_progress" || engineStatus === "thinking") return;
      const chess = chessRef.current;
      if (chess.turn() !== playerColor) return;

      const sessionId = gameSessionRef.current;
      const fenBefore = chess.fen();
      const prevEval = evalScore;
      const prevBestUci = bestMoveUci;
      const prevPvUci = bestPvUci;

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

      const fenAfter = chess.fen();
      setFen(fenAfter);
      setHistorySans(chess.history());
      setLastMove([move.from as Key, move.to as Key]);
      setHintArrow([]);
      setMoveBadge(null);
      setCoachNote(null);

      if (
        checkTerminalAndSave(
          chess,
          playerColor,
          activeLevel.id,
          activeLevel.sparringConfig.targetElo
        )
      ) {
        return;
      }

      const engine = engineRef.current;
      if (!engine || engineStatus !== "ready") return;

      setEngineStatus("thinking");
      try {
        try {
          // Evaluate move quality quickly with Stockfish WASM
          const afterEvalRes = await engine.evaluatePosition(fenAfter, {
            depth: 8,
            multiPv: 1,
          });
          if (sessionId !== gameSessionRef.current) return;

          const afterScore = afterEvalRes.lines[0]?.score ?? prevEval;
          setEvalScore(afterScore);

          const classification = classifyMove(
            prevEval,
            afterScore,
            playerColor,
            move.uci,
            prevBestUci ?? undefined
          );
          const badgeStyle = BADGE_MAP[classification];
          setMoveBadge({
            square: move.to as Key,
            symbol: badgeStyle.symbol,
            color: badgeStyle.color,
            label: badgeStyle.label,
          });

          // Request grounded Coach nudge on mistakes or blunders
          const playerMovePly = chess.history().length;
          if (classification === "blunder" || classification === "mistake") {
            void fetch("/api/coach/explain-move", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fenBefore,
                fenAfter,
                moveSan: applied.san,
                bestMoveUci: prevBestUci,
                classification,
                evalBeforeCp: prevEval.cp,
                evalAfterCp: afterScore.cp,
                mateBefore: prevEval.mate,
                mateAfter: afterScore.mate,
                pvUci: prevPvUci,
                levelId: activeLevel.id,
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((data: { explanation?: string } | null) => {
                const currentPly = chessRef.current.history().length;
                if (
                  !data?.explanation ||
                  sessionId !== gameSessionRef.current ||
                  currentPly < playerMovePly ||
                  currentPly > playerMovePly + 1
                ) {
                  return;
                }
                setCoachNote({
                  kind: classification === "blunder" ? "error" : "warning",
                  title:
                    classification === "blunder"
                      ? `Blunder Check (${applied.san}??)`
                      : `Coach Nudge (${applied.san}?)`,
                  body: data.explanation,
                  showTakeBack: true,
                  showBestArrow: Boolean(prevBestUci),
                  retryBestMoveUci: prevBestUci,
                });
              })
              .catch(() => {});
          } else if (classification === "best" || classification === "excellent") {
            setCoachNote({
              kind: "success",
              title: `Strong move! (${applied.san})`,
              body: "Clean play — stay alert for your opponent's reply.",
            });
          }
        } catch {
          // If post-move evaluation times out, skip grading this ply and still proceed with the bot's reply.
          if (sessionId !== gameSessionRef.current) return;
        }

        // Play calibrated bot reply
        await triggerBotReply(
          sessionId,
          playerColor,
          activeLevel.id,
          activeLevel.sparringConfig.targetElo
        );
      } catch {
        if (sessionId === gameSessionRef.current) setEngineStatus("ready");
      }
    },
    [
      activeLevel.id,
      activeLevel.sparringConfig.targetElo,
      bestMoveUci,
      bestPvUci,
      checkTerminalAndSave,
      engineStatus,
      evalScore,
      gameResult,
      playerColor,
      triggerBotReply,
    ]
  );

  const handleTakeBack = useCallback(
    (previewArrowUci?: string | null) => {
      if (gameResult !== "in_progress") return;
      gameSessionRef.current += 1;
      const sessionId = gameSessionRef.current;
      const chess = chessRef.current;

      // Undo back to player's turn (usually 2 plies: bot reply + player move; or 1 ply if bot hasn't moved)
      if (chess.history().length === 0) return;
      chess.undo();
      if (chess.turn() !== playerColor && chess.history().length > 0) {
        chess.undo();
      }

      const restoredFen = chess.fen();
      setFen(restoredFen);
      setHistorySans(chess.history());
      setLastMove(undefined);
      setMoveBadge(null);
      setHintArrow(
        previewArrowUci && previewArrowUci.length >= 4
          ? [
              {
                orig: previewArrowUci.slice(0, 2) as Key,
                dest: previewArrowUci.slice(2, 4) as Key,
                brush: "green",
              },
            ]
          : []
      );
      setBestMoveUci(null);
      setBestPvUci([]);
      setCoachNote({
        kind: "info",
        title: previewArrowUci ? "Best Alternative Shown" : "Move Taken Back",
        body: previewArrowUci
          ? "Follow the green arrow to try the coach's recommended move!"
          : "Try a stronger candidate move! Tap Hint Arrow if you'd like a nudge.",
      });

      evaluatePositionForSession(sessionId, restoredFen);
    },
    [evaluatePositionForSession, gameResult, playerColor]
  );

  const handleRequestHint = useCallback(async () => {
    if (gameResult !== "in_progress") return;
    const engine = engineRef.current;
    if (!engine) return;

    const sessionId = gameSessionRef.current;
    setEngineStatus("thinking");
    try {
      const currentFen = chessRef.current.fen();
      const evalRes = await engine.evaluatePosition(currentFen, {
        depth: 10,
        multiPv: 1,
      });
      if (sessionId !== gameSessionRef.current) return;

      const uci = evalRes.bestMove ?? evalRes.lines[0]?.pv[0] ?? null;
      const pv = evalRes.lines[0]?.pv ?? [];
      if (uci && uci.length >= 4) {
        setBestMoveUci(uci);
        setBestPvUci(pv);
        setHintArrow([
          {
            orig: uci.slice(0, 2) as Key,
            dest: uci.slice(2, 4) as Key,
            brush: "green",
          },
        ]);

        const res = await fetch("/api/coach/hint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fen: currentFen,
            tier: 3,
            bestMoveUci: uci,
            pvUci: pv,
            levelId: activeLevel.id,
          }),
        });
        if (sessionId !== gameSessionRef.current) return;
        if (res.ok) {
          const data = (await res.json()) as { hint: string };
          if (sessionId !== gameSessionRef.current) return;
          setCoachNote({
            kind: "info",
            title: "Coach Hint",
            body: data.hint,
          });
        } else {
          setCoachNote({
            kind: "info",
            title: "Coach Hint",
            body: "Follow the green arrow on the board — tap Hint Arrow again if you want a written tip.",
          });
        }
      }
    } catch {
      if (sessionId === gameSessionRef.current) {
        setCoachNote({
          kind: "warning",
          title: "Hint Unavailable",
          body: "Could not load a coach hint right now. Check your connection and tap Hint Arrow to try again.",
        });
      }
    } finally {
      if (sessionId === gameSessionRef.current) {
        setEngineStatus("ready");
      }
    }
  }, [activeLevel.id, gameResult]);

  const handleResign = useCallback(() => {
    if (gameResult !== "in_progress") return;
    gameSessionRef.current += 1;
    setGameResult("loss");
    setResultReason("You resigned. Review the game to spot key turning points!");
    setHintArrow([]);
    setCoachNote(null);
    setEngineStatus("ready");
    void persistCompletedGame(
      "loss",
      chessRef.current.pgn() || "*",
      activeLevel.id,
      playerColor,
      activeLevel.sparringConfig.targetElo
    );
  }, [
    activeLevel.id,
    activeLevel.sparringConfig.targetElo,
    gameResult,
    persistCompletedGame,
    playerColor,
  ]);

  const orientation = playerColor === "w" ? "white" : "black";

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Top Setup Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 ring-1 ring-amber-500/30">
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>Guided Sparring</span>
          </span>

          <label htmlFor="sparring-level-select" className="sr-only">
            Select sparring level
          </label>
          <select
            id="sparring-level-select"
            data-testid="sparring-level-select"
            value={activeLevel.id}
            onChange={(e) => {
              const nextId = Number(e.target.value);
              const nextLevel =
                unlockedLevels.find((l) => l.id === nextId) ?? activeLevel;
              setSelectedLevelId(nextLevel.id);
              setPresetIndex(0);
              startNewGame(nextLevel, 0, playerColor);
            }}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-100"
          >
            {unlockedLevels.map((l) => (
              <option key={l.id} value={l.id}>
                Level {l.orderIndex} · {l.sparringConfig.targetElo} Elo
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-xl border border-slate-700 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => {
                setPlayerColor("w");
                startNewGame(activeLevel, presetIndex, "w");
              }}
              className={`min-h-11 min-w-11 rounded-lg px-3 text-xs font-semibold transition ${
                playerColor === "w"
                  ? "bg-slate-100 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              White
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayerColor("b");
                startNewGame(activeLevel, presetIndex, "b");
              }}
              className={`min-h-11 min-w-11 rounded-lg px-3 text-xs font-semibold transition ${
                playerColor === "b"
                  ? "bg-slate-700 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Black
            </button>
          </div>
        </div>

        <span
          data-testid="engine-status"
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            engineStatus === "ready"
              ? "bg-emerald-500/15 text-emerald-300"
              : engineStatus === "thinking"
                ? "bg-amber-500/15 text-amber-300"
                : engineStatus === "error"
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-slate-800 text-slate-300"
          }`}
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {engineStatus === "ready"
              ? "Stockfish 19 Ready"
              : engineStatus === "thinking"
                ? "Stockfish Thinking..."
                : engineStatus === "error"
                  ? "Engine Offline"
                  : "Loading Stockfish..."}
          </span>
        </span>
      </div>

      {/* Mobile Portrait Stacked / iPad Landscape & Desktop Split Studio */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,560px)_1fr] lg:items-start lg:gap-5">
        {/* Left/Top: Adaptive EvalBar + Square Board */}
        <div className="mx-auto flex w-full max-w-[min(100%,40dvh)] flex-col gap-2 sm:max-w-[min(100%,48dvh)] lg:max-w-none lg:flex-row lg:items-stretch">
          <div className="lg:hidden">
            <EvalBar score={evalScore} orientation="horizontal" />
          </div>
          <div className="hidden lg:flex">
            <EvalBar score={evalScore} orientation="vertical" />
          </div>

          <div className="flex-1">
            <ChessBoard
              fen={fen}
              orientation={orientation}
              interactive={
                gameResult === "in_progress" && engineStatus === "ready"
              }
              allowedColor={orientation}
              lastMove={lastMove}
              arrows={hintArrow}
              moveBadge={moveBadge}
              showDrawToggle={true}
              onMove={(m) => void handlePlayerMove(m)}
            />
          </div>
        </div>

        {/* Right/Bottom: Above-the-Fold Controls + Coach Panel + Move List */}
        <div className="flex flex-col gap-3">
          {/* Primary Sparring Action Bar (Above the Fold on Phones!) */}
          <div
            data-testid="sparring-primary-controls"
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-3"
          >
            <button
              type="button"
              data-testid="sparring-hint-button"
              disabled={gameResult !== "in_progress" || engineStatus !== "ready"}
              onClick={() => void handleRequestHint()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              <span>Hint Arrow</span>
            </button>

            <button
              type="button"
              data-testid="sparring-takeback-button"
              disabled={
                gameResult !== "in_progress" || historySans.length === 0
              }
              onClick={() => handleTakeBack()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Take Back</span>
            </button>

            <button
              type="button"
              onClick={() => startNewGame(activeLevel, presetIndex, playerColor)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>New Game</span>
            </button>

            {gameResult === "in_progress" && (
              <button
                type="button"
                data-testid="sparring-resign-button"
                onClick={handleResign}
                className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                <span>Resign</span>
              </button>
            )}
          </div>

          {/* Post-Game Result & Review Card */}
          {gameResult !== "in_progress" && (
            <section
              data-testid="sparring-result-banner"
              className={`flex flex-col gap-3 rounded-2xl border p-4 ${
                gameResult === "win"
                  ? "border-emerald-500/50 bg-emerald-500/15"
                  : "border-slate-700 bg-slate-900"
              }`}
            >
              <div className="flex items-center gap-2">
                <Trophy
                  className={`h-5 w-5 ${
                    gameResult === "win"
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-white">
                  {gameResult === "win"
                    ? "Victory — Mastery Gate Sparring Win Recorded!"
                    : gameResult === "draw"
                      ? "Draw — Win Required for Mastery Gate"
                      : "Game Complete"}
                </h2>
              </div>
              <p className="text-xs text-slate-200">{resultReason}</p>
              <div className="flex flex-wrap items-center gap-2">
                {savedGameId ? (
                  <Link
                    href={`/games/${savedGameId}`}
                    data-testid="sparring-review-link"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <span>Review Gameplay &amp; Improvements</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : savingGame ? (
                  <span className="inline-flex min-h-11 items-center text-xs text-slate-300">
                    Saving game...
                  </span>
                ) : saveError && pendingSavePayload ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-rose-300">{saveError}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void persistCompletedGame(
                          pendingSavePayload.finalResult,
                          pendingSavePayload.pgnText,
                          pendingSavePayload.levelId,
                          pendingSavePayload.color,
                          pendingSavePayload.botElo
                        )
                      }
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 text-xs font-semibold text-rose-100 hover:bg-rose-500/25"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry Save</span>
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex min-h-11 items-center text-xs text-slate-300">
                    Game not yet saved
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    startNewGame(activeLevel, presetIndex, playerColor)
                  }
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-semibold text-white hover:bg-slate-700"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Rematch</span>
                </button>
              </div>
            </section>
          )}

          {/* Grounded AI Coach Panel */}
          <CoachPanel
            key={`sparring-${activeLevel.id}-${coachSessionKey}`}
            fen={fen}
            levelId={activeLevel.id}
            contextType="sparring"
            contextId={`sparring-l${activeLevel.id}`}
            bestMoveUci={bestMoveUci}
            pvUci={bestPvUci}
            headlineNote={coachNote}
            onTakeBack={() => handleTakeBack()}
            onShowBestArrow={() => {
              if (
                coachNote?.retryBestMoveUci &&
                coachNote.retryBestMoveUci.length >= 4
              ) {
                handleTakeBack(coachNote.retryBestMoveUci);
              } else if (bestMoveUci && bestMoveUci.length >= 4) {
                setHintArrow([
                  {
                    orig: bestMoveUci.slice(0, 2) as Key,
                    dest: bestMoveUci.slice(2, 4) as Key,
                    brush: "green",
                  },
                ]);
              }
            }}
          />

          {/* Thematic Position Switcher & Move History */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {activeLevel.sparringConfig.thematicPositions.length > 1 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Thematic Starting Positions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeLevel.sparringConfig.thematicPositions.map(
                    (preset, idx) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setPresetIndex(idx);
                          setPlayerColor(preset.playerColor);
                          startNewGame(activeLevel, idx, preset.playerColor);
                        }}
                        className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition ${
                          idx === presetIndex
                            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                            : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {preset.name}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Moves ({Math.ceil(historySans.length / 2)})
              </p>
              {historySans.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Make your first move on the board to begin sparring.
                </p>
              ) : (
                <div
                  data-testid="sparring-move-list"
                  className="flex max-h-28 flex-wrap gap-x-2 gap-y-1 overflow-y-auto font-mono text-xs text-slate-200"
                >
                  {historySans.map((san, idx) => (
                    <span key={`${idx}-${san}`}>
                      {idx % 2 === 0 ? (
                        <span className="mr-1 text-slate-500">
                          {Math.floor(idx / 2) + 1}.
                        </span>
                      ) : null}
                      {san}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import type { Key } from "@lichess-org/chessground/types";
import { Chess, type Square } from "chess.js";
import {
  ChevronRight,
  Cpu,
  FileText,
  Flag,
  History,
  RefreshCw,
  RotateCcw,
  Swords,
  Trophy,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChessBoard,
  type BoardMoveEvent,
  type BoardTheme,
} from "@/components/board/ChessBoard";
import { EvalBar } from "@/components/board/EvalBar";
import type { EngineScore } from "@/lib/chess/eval-utils";
import { StockfishBrowserClient } from "@/lib/engine/stockfish-client";

export interface RecentGameItem {
  id: string;
  mode: "sparring" | "free_play" | "imported";
  levelId: number | null;
  playerColor: "w" | "b";
  botElo: number | null;
  result: "win" | "loss" | "draw" | "in_progress";
  accuracyWhite: number | null;
  accuracyBlack: number | null;
  acpl: number | null;
  hasAnalysis: boolean;
  createdAt: string;
}

export interface FreePlayStudioProps {
  initialGames: RecentGameItem[];
  userEstimatedElo: number;
}

const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const ELO_PRESETS = [650, 900, 1200, 1500, 1800];

const SAMPLE_PGNS = [
  {
    id: "italian-blunder",
    label: "Sample: Italian Blunder (White)",
    playerColor: "w" as const,
    result: "loss" as const,
    pgn: `[Event "Club Training Game"]
[White "Learner"]
[Black "Opponent"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. Nxe5 Nxe5 5. O-O Nxc4 0-1`,
  },
  {
    id: "legals-mate",
    label: "Sample: Legal's Mate Trap (Black)",
    playerColor: "b" as const,
    result: "loss" as const,
    pgn: `[Event "Tactical Trap Study"]
[White "Tactician"]
[Black "Learner"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0`,
  },
];

function inferResultFromPgn(
  chess: Chess,
  playerColor: "w" | "b"
): "win" | "loss" | "draw" {
  const headerResult = chess.header().Result;
  if (headerResult === "1-0") return playerColor === "w" ? "win" : "loss";
  if (headerResult === "0-1") return playerColor === "b" ? "win" : "loss";
  if (headerResult === "1/2-1/2") return "draw";

  if (chess.isCheckmate()) {
    const loser = chess.turn();
    return loser === playerColor ? "loss" : "win";
  }
  return "draw";
}

function formatModeLabel(mode: RecentGameItem["mode"]): string {
  if (mode === "sparring") return "Sparring";
  if (mode === "free_play") return "Free Play";
  return "Imported";
}

export function FreePlayStudio({
  initialGames,
  userEstimatedElo,
}: FreePlayStudioProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"bot" | "import">("bot");
  const [recentGames, setRecentGames] =
    useState<RecentGameItem[]>(initialGames);

  // Free Play vs Bot state
  const defaultBotElo = Math.max(
    600,
    Math.min(2000, Math.round(userEstimatedElo / 50) * 50)
  );
  const [targetElo, setTargetElo] = useState<number>(defaultBotElo);
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");
  const [boardTheme, setBoardTheme] = useState<BoardTheme>("green");

  const chessRef = useRef<Chess>(new Chess(START_FEN));
  const engineRef = useRef<StockfishBrowserClient | null>(null);
  const gameSessionRef = useRef(0);
  const evaluatedInitialSessionRef = useRef<number | null>(null);

  const [fen, setFen] = useState(START_FEN);
  const [historySans, setHistorySans] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [evalScore, setEvalScore] = useState<EngineScore>({
    cp: 20,
    mate: null,
  });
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
  const [pendingSavePayload, setPendingSavePayload] = useState<{
    finalResult: "win" | "loss" | "draw";
    pgnText: string;
    color: "w" | "b";
    botElo: number;
  } | null>(null);

  // PGN Import state
  const [pgnText, setPgnText] = useState("");
  const [importColor, setImportColor] = useState<"w" | "b">("w");
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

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
      pgn: string,
      color: "w" | "b",
      botElo: number
    ) => {
      const sessionId = gameSessionRef.current;
      setPendingSavePayload({ finalResult, pgnText: pgn, color, botElo });
      setSaveError(null);
      setSavingGame(true);
      try {
        const res = await fetch("/api/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "free_play",
            levelId: null,
            playerColor: color,
            botElo,
            pgn: pgn || "*",
            result: finalResult,
          }),
        });
        if (!res.ok) {
          if (sessionId === gameSessionRef.current) {
            setSaveError(
              "Could not save game. Check your connection and retry."
            );
          }
          return;
        }
        const data = (await res.json()) as { id: string };
        window.dispatchEvent(new Event("chess-tutor:stats-updated"));
        if (sessionId === gameSessionRef.current) {
          setSavedGameId(data.id);
          setSaveError(null);
          setPendingSavePayload(null);
          setRecentGames((prev) => [
            {
              id: data.id,
              mode: "free_play",
              levelId: null,
              playerColor: color,
              botElo,
              result: finalResult,
              accuracyWhite: null,
              accuracyBlack: null,
              acpl: null,
              hasAnalysis: false,
              createdAt: new Date().toISOString(),
            },
            ...prev.slice(0, 19),
          ]);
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
    (chess: Chess, color: "w" | "b", botElo: number): boolean => {
      if (!chess.isGameOver()) return false;
      let outcome: "win" | "loss" | "draw" = "draw";
      let reason = "Draw";

      if (chess.isCheckmate()) {
        const loser = chess.turn();
        outcome = loser === color ? "loss" : "win";
        reason =
          outcome === "win"
            ? "Checkmate! Great victory!"
            : "Checkmated by the bot.";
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
      setEngineStatus("ready");
      void persistCompletedGame(outcome, chess.pgn(), color, botElo);
      return true;
    },
    [persistCompletedGame]
  );

  const evaluatePositionForSession = useCallback(
    (sessionId: number, targetFen: string) => {
      const engine = engineRef.current;
      if (!engine) {
        if (sessionId === gameSessionRef.current) setEngineStatus("ready");
        return;
      }
      setEngineStatus("thinking");
      void engine
        .evaluatePosition(targetFen, { depth: 8, multiPv: 1 })
        .then((res) => {
          if (sessionId !== gameSessionRef.current) return;
          const top = res.lines[0];
          if (top) setEvalScore(top.score);
        })
        .catch(() => {})
        .finally(() => {
          if (sessionId === gameSessionRef.current) setEngineStatus("ready");
        });
    },
    []
  );

  const triggerBotReply = useCallback(
    async (sessionId: number, color: "w" | "b", botElo: number) => {
      const engine = engineRef.current;
      const chess = chessRef.current;
      if (!engine || chess.isGameOver() || chess.turn() === color) return;

      setEngineStatus("thinking");
      try {
        let botUci: string | null = null;
        try {
          botUci = await engine.getCalibratedBotMove(chess.fen(), botElo);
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

          if (!checkTerminalAndSave(chess, color, botElo)) {
            const evalRes = await engine.evaluatePosition(chess.fen(), {
              depth: 8,
              multiPv: 1,
            });
            if (sessionId !== gameSessionRef.current) return;
            const top = evalRes.lines[0];
            if (top) setEvalScore(top.score);
          }
        }
      } catch {
        // Recover cleanly without crashing
      } finally {
        if (sessionId === gameSessionRef.current) setEngineStatus("ready");
      }
    },
    [checkTerminalAndSave]
  );

  const startNewGame = useCallback(
    (nextColor: "w" | "b", nextElo: number) => {
      gameSessionRef.current += 1;
      const sessionId = gameSessionRef.current;
      const fresh = new Chess(START_FEN);
      chessRef.current = fresh;
      setFen(START_FEN);
      setHistorySans([]);
      setLastMove(undefined);
      setEvalScore({ cp: 20, mate: null });
      setGameResult("in_progress");
      setResultReason(null);
      setSavedGameId(null);
      setSavingGame(false);
      setSaveError(null);
      setPendingSavePayload(null);

      if (!engineRef.current) return;
      evaluatedInitialSessionRef.current = sessionId;
      if (fresh.turn() !== nextColor) {
        void triggerBotReply(sessionId, nextColor, nextElo);
      } else {
        evaluatePositionForSession(sessionId, START_FEN);
      }
    },
    [evaluatePositionForSession, triggerBotReply]
  );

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
      void triggerBotReply(sessionId, playerColor, targetElo);
    } else {
      evaluatePositionForSession(sessionId, chessRef.current.fen());
    }
  }, [
    engineStatus,
    evaluatePositionForSession,
    gameResult,
    historySans.length,
    playerColor,
    targetElo,
    triggerBotReply,
  ]);

  const handlePlayerMove = useCallback(
    async (move: BoardMoveEvent) => {
      if (gameResult !== "in_progress" || engineStatus === "thinking") return;
      const chess = chessRef.current;
      if (chess.turn() !== playerColor) return;

      const sessionId = gameSessionRef.current;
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

      if (checkTerminalAndSave(chess, playerColor, targetElo)) {
        return;
      }

      const engine = engineRef.current;
      if (!engine || engineStatus !== "ready") return;

      setEngineStatus("thinking");
      try {
        try {
          const evalRes = await engine.evaluatePosition(fenAfter, {
            depth: 7,
            multiPv: 1,
          });
          if (sessionId !== gameSessionRef.current) return;
          const top = evalRes.lines[0];
          if (top) setEvalScore(top.score);
        } catch {
          if (sessionId !== gameSessionRef.current) return;
        }

        await triggerBotReply(sessionId, playerColor, targetElo);
      } catch {
        if (sessionId === gameSessionRef.current) setEngineStatus("ready");
      }
    },
    [
      checkTerminalAndSave,
      engineStatus,
      gameResult,
      playerColor,
      targetElo,
      triggerBotReply,
    ]
  );

  const handleTakeBack = useCallback(() => {
    if (gameResult !== "in_progress") return;
    const chess = chessRef.current;
    if (chess.history().length === 0) return;

    gameSessionRef.current += 1;
    const sessionId = gameSessionRef.current;

    chess.undo();
    if (chess.turn() !== playerColor && chess.history().length > 0) {
      chess.undo();
    }

    const restoredFen = chess.fen();
    setFen(restoredFen);
    setHistorySans(chess.history());
    setLastMove(undefined);
    evaluatePositionForSession(sessionId, restoredFen);
  }, [evaluatePositionForSession, gameResult, playerColor]);

  const handleResign = useCallback(() => {
    if (gameResult !== "in_progress") return;
    gameSessionRef.current += 1;
    setGameResult("loss");
    setResultReason(
      "Game ended by resignation. Open the Post-Game Review for move-by-move blunder analysis!"
    );
    setEngineStatus("ready");
    void persistCompletedGame(
      "loss",
      chessRef.current.pgn() || "*",
      playerColor,
      targetElo
    );
  }, [gameResult, persistCompletedGame, playerColor, targetElo]);

  const handleImportSubmit = async () => {
    const trimmed = pgnText.trim();
    if (!trimmed) {
      setImportError("Paste a PGN or tap a sample game below first.");
      return;
    }

    const parsedChess = new Chess();
    try {
      parsedChess.loadPgn(trimmed);
    } catch {
      setImportError(
        "Could not parse that PGN. Check that all moves are legal standard chess notation."
      );
      return;
    }

    if (parsedChess.history().length === 0) {
      setImportError("That PGN has no moves yet. Import a game with at least 1 move.");
      return;
    }

    setImportError(null);
    setImporting(true);
    try {
      const detectedResult = inferResultFromPgn(parsedChess, importColor);
      const res = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "imported",
          levelId: null,
          playerColor: importColor,
          botElo: null,
          pgn: trimmed,
          result: detectedResult,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setImportError(err.error ?? "Could not import PGN. Please try again.");
        return;
      }
      const data = (await res.json()) as { id: string };
      router.push(`/games/${data.id}`);
    } catch {
      setImportError("Network error while importing PGN. Please try again.");
    } finally {
      setImporting(false);
    }
  };

  const orientation = playerColor === "w" ? "white" : "black";

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Free Play and PGN Import"
          className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "bot"}
            data-testid="play-tab-bot"
            onClick={() => setActiveTab("bot")}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
              activeTab === "bot"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Swords className="h-4 w-4" aria-hidden="true" />
            <span>Free Play Bot</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "import"}
            data-testid="play-tab-import"
            onClick={() => setActiveTab("import")}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
              activeTab === "import"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Import PGN</span>
          </button>
        </div>

        <span
          data-testid="freeplay-engine-status"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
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
            {engineStatus === "loading"
              ? "Loading Stockfish 19..."
              : engineStatus === "thinking"
                ? "Bot thinking..."
                : engineStatus === "error"
                  ? "Engine error"
                  : `Stockfish 19 (${targetElo} Elo)`}
          </span>
        </span>
      </div>

      {/* TAB 1: FREE PLAY VS CUSTOM ELO BOT */}
      {activeTab === "bot" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:items-start lg:gap-5">
          {/* Board + Adaptive EvalBar */}
          <div className="flex flex-col items-center gap-2 lg:flex-row lg:items-stretch lg:justify-center">
            <div className="w-full max-w-[min(100%,40dvh)] lg:hidden">
              <EvalBar
                score={evalScore}
                orientation="horizontal"
                flipped={orientation === "black"}
              />
            </div>

            <div className="hidden lg:flex lg:h-[min(540px,70dvh)]">
              <EvalBar
                score={evalScore}
                orientation="vertical"
                flipped={orientation === "black"}
              />
            </div>

            <div className="w-full max-w-[min(100%,40dvh)] lg:max-w-[540px]">
              <ChessBoard
                fen={fen}
                orientation={orientation}
                interactive={
                  gameResult === "in_progress" && engineStatus === "ready"
                }
                allowedColor={orientation}
                lastMove={lastMove}
                theme={boardTheme}
                showDrawToggle={false}
                onMove={handlePlayerMove}
              />
            </div>
          </div>

          {/* Right/Bottom Controls + Bot Calibration */}
          <div className="flex flex-col gap-3">
            {/* Above-the-Fold Primary Controls */}
            <div
              data-testid="freeplay-primary-controls"
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-3"
            >
              <button
                type="button"
                disabled={
                  gameResult !== "in_progress" || historySans.length === 0
                }
                onClick={handleTakeBack}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Take Back</span>
              </button>

              <button
                type="button"
                onClick={() => startNewGame(playerColor, targetElo)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>New Game</span>
              </button>

              {gameResult === "in_progress" && (
                <button
                  type="button"
                  data-testid="freeplay-resign-button"
                  onClick={handleResign}
                  className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>Resign</span>
                </button>
              )}
            </div>

            {/* Completed Game Banner */}
            {gameResult !== "in_progress" && (
              <section
                data-testid="freeplay-result-banner"
                className="flex flex-col gap-2.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4"
              >
                <div className="flex items-center gap-2">
                  <Trophy
                    className="h-5 w-5 text-emerald-300"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-bold text-white">
                    {gameResult === "win"
                      ? "Victory!"
                      : gameResult === "draw"
                        ? "Drawn Game"
                        : "Game Complete"}
                  </h2>
                </div>
                <p className="text-xs text-slate-200">{resultReason}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {savedGameId ? (
                    <Link
                      href={`/games/${savedGameId}`}
                      data-testid="freeplay-review-link"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <span>Open Post-Game Blunder Review</span>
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
                            pendingSavePayload.color,
                            pendingSavePayload.botElo
                          )
                        }
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 text-xs font-semibold text-rose-100"
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>Retry Save</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </section>
            )}

            {/* Opponent Strength & Side Controls */}
            <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="freeplay-elo-slider"
                  className="text-xs font-bold uppercase tracking-wider text-slate-300"
                >
                  Bot Strength
                </label>
                <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  {targetElo} Elo
                </span>
              </div>

              <input
                id="freeplay-elo-slider"
                type="range"
                min={600}
                max={2000}
                step={50}
                value={targetElo}
                onChange={(e) => {
                  setTargetElo(Number(e.target.value));
                }}
                className="h-2 w-full cursor-pointer accent-emerald-500"
              />

              <div className="flex flex-wrap gap-1.5">
                {ELO_PRESETS.map((elo) => (
                  <button
                    key={elo}
                    type="button"
                    onClick={() => {
                      setTargetElo(elo);
                      startNewGame(playerColor, elo);
                    }}
                    className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition ${
                      targetElo === elo
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                        : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {elo}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Play as:</span>
                  {(["w", "b"] as const).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setPlayerColor(color);
                        startNewGame(color, targetElo);
                      }}
                      className={`min-h-11 rounded-xl border px-3 text-xs font-semibold ${
                        playerColor === color
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {color === "w" ? "White" : "Black"}
                    </button>
                  ))}
                </div>

                <label className="sr-only" htmlFor="freeplay-theme-select">
                  Board theme
                </label>
                <select
                  id="freeplay-theme-select"
                  value={boardTheme}
                  onChange={(e) => setBoardTheme(e.target.value as BoardTheme)}
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-200"
                >
                  <option value="green">Green Board</option>
                  <option value="slate">Slate Board</option>
                  <option value="walnut">Walnut Board</option>
                </select>
              </div>
            </section>

            {/* Compact Move History */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Moves ({historySans.length} plies)
              </p>
              {historySans.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Make your first move on the board to begin! Every finished
                  game opens directly into full Stockfish blunder review.
                </p>
              ) : (
                <div className="flex max-h-24 flex-wrap gap-x-2 gap-y-1 overflow-y-auto font-mono text-xs text-slate-200">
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
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: IMPORT PGN FOR FULL POST-GAME REVIEW */}
      {activeTab === "import" && (
        <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-emerald-300">
              <FileText className="h-5 w-5" aria-hidden="true" />
              <h1 className="text-lg font-bold text-white">
                Import PGN for Blunder Analysis &amp; Coach Review
              </h1>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Paste a game from Lichess, Chess.com, or over-the-board play.
              Stockfish 19 WASM will evaluate every ply in your browser, plot an
              interactive Evaluation Graph, and generate a personalized Coach
              Report Card with curriculum recommendations.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_PGNS.map((sample, idx) => (
              <button
                key={sample.id}
                type="button"
                data-testid={
                  idx === 0 ? "pgn-load-sample" : `pgn-load-sample-${sample.id}`
                }
                onClick={() => {
                  setPgnText(sample.pgn);
                  setImportColor(sample.playerColor);
                  setImportError(null);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                <span>{sample.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="pgn-import-textarea"
              className="text-xs font-semibold text-slate-300"
            >
              Game PGN
            </label>
            <textarea
              id="pgn-import-textarea"
              data-testid="pgn-import-input"
              rows={6}
              value={pgnText}
              onChange={(e) => {
                setPgnText(e.target.value);
                if (importError) setImportError(null);
              }}
              placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">
                Review from my side:
              </span>
              {(["w", "b"] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setImportColor(color)}
                  className={`min-h-11 rounded-xl border px-3.5 text-xs font-semibold ${
                    importColor === color
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {color === "w" ? "White" : "Black"}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="pgn-import-submit"
              disabled={importing}
              onClick={() => void handleImportSubmit()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {importing ? "Saving & Opening Review..." : "Analyze Game"}
              </span>
            </button>
          </div>

          {importError && (
            <p
              role="alert"
              data-testid="pgn-import-error"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {importError}
            </p>
          )}
        </section>
      )}

      {/* RECENT GAMES LIST (1-Tap jump to Post-Game Review) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-bold text-white">Recent Games</h2>
          </div>
          <span className="text-xs text-slate-400">
            {recentGames.length} saved
          </span>
        </div>

        {recentGames.length === 0 ? (
          <p className="text-xs text-slate-400">
            No games saved yet. Play a sparring match, start a Free Play game
            above, or import a PGN to unlock your Post-Game Review archive.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentGames.map((g) => {
              const playerAcc =
                g.playerColor === "w" ? g.accuracyWhite : g.accuracyBlack;
              return (
                <Link
                  key={g.id}
                  href={`/games/${g.id}`}
                  data-testid={`recent-game-${g.id}`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs transition hover:border-emerald-500/50 hover:bg-slate-900"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                      <span>{formatModeLabel(g.mode)}</span>
                      {g.botElo ? (
                        <span className="text-slate-400">· {g.botElo} Elo</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span
                        className={
                          g.result === "win"
                            ? "font-semibold text-emerald-300"
                            : g.result === "loss"
                              ? "font-semibold text-rose-300"
                              : "font-semibold text-amber-300"
                        }
                      >
                        {g.result.toUpperCase()}
                      </span>
                      <span>
                        {g.playerColor === "w" ? "White" : "Black"}
                      </span>
                      {playerAcc != null ? (
                        <span className="text-emerald-300">
                          {Math.round(playerAcc)}% acc
                        </span>
                      ) : (
                        <span>Review ready</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

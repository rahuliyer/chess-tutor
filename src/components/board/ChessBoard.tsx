"use client";

import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.brown.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./board-themes.css";

import { Chessground } from "@lichess-org/chessground";
import type { Api as ChessgroundApi } from "@lichess-org/chessground/api";
import type { Config as ChessgroundConfig } from "@lichess-org/chessground/config";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";
import { Chess, type Square } from "chess.js";
import { Pencil, Trash2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

export type BoardTheme = "green" | "slate" | "walnut";

export interface BoardArrow {
  orig: Key;
  dest?: Key;
  brush?: "green" | "red" | "blue" | "yellow";
}

export interface MoveBadge {
  square: Key;
  symbol: string;
  color: string;
  label?: string;
}

export interface BoardMoveEvent {
  from: Square;
  to: Square;
  promotion?: "q" | "r" | "b" | "n";
  san: string;
  uci: string;
  fen: string;
}

export interface ChessBoardProps {
  fen: string;
  orientation?: "white" | "black";
  interactive?: boolean;
  allowedColor?: "white" | "black" | "both";
  lastMove?: [Key, Key];
  arrows?: BoardArrow[];
  moveBadge?: MoveBadge | null;
  theme?: BoardTheme;
  showDrawToggle?: boolean;
  resetNonce?: number;
  onMove?: (move: BoardMoveEvent) => void;
}

function computeLegalDests(fen: string): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true });
    for (const move of moves) {
      const from = move.from as Key;
      const to = move.to as Key;
      const list = dests.get(from) ?? [];
      if (!list.includes(to)) {
        list.push(to);
      }
      dests.set(from, list);
    }
  } catch {
    // invalid FEN returns empty dests safely
  }
  return dests;
}

function squareToPercentCoords(
  square: Key,
  orientation: "white" | "black",
): { leftPercent: number; topPercent: number } {
  const fileIndex = square.charCodeAt(0) - 97; // 0..7 for a..h
  const rankIndex = Number(square[1]) - 1; // 0..7 for 1..8
  const col = orientation === "white" ? fileIndex : 7 - fileIndex;
  const row = orientation === "white" ? 7 - rankIndex : rankIndex;
  return {
    leftPercent: col * 12.5,
    topPercent: row * 12.5,
  };
}

function pointerEventToSquare(
  e: ReactPointerEvent<HTMLDivElement>,
  orientation: "white" | "black",
): Key | null {
  const rect = e.currentTarget.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  const col = Math.floor(x * 8);
  const row = Math.floor(y * 8);
  const fileIdx = orientation === "white" ? col : 7 - col;
  const rankIdx = orientation === "white" ? 7 - row : row;
  const file = String.fromCharCode(97 + fileIdx);
  const rank = String(rankIdx + 1);
  return `${file}${rank}` as Key;
}

const PROMOTION_CHOICES: Array<{
  piece: "q" | "r" | "b" | "n";
  label: string;
  glyphWhite: string;
  glyphBlack: string;
}> = [
  { piece: "q", label: "Queen", glyphWhite: "♕", glyphBlack: "♛" },
  { piece: "r", label: "Rook", glyphWhite: "♖", glyphBlack: "♜" },
  { piece: "b", label: "Bishop", glyphWhite: "♗", glyphBlack: "♝" },
  { piece: "n", label: "Knight", glyphWhite: "♘", glyphBlack: "♞" },
];

export function ChessBoard({
  fen,
  orientation = "white",
  interactive = true,
  allowedColor = "both",
  lastMove,
  arrows = [],
  moveBadge = null,
  theme = "walnut",
  showDrawToggle = false,
  resetNonce = 0,
  onMove,
}: ChessBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<ChessgroundApi | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: "w" | "b";
  } | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [drawStart, setDrawStart] = useState<Key | null>(null);

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const fenRef = useRef(fen);
  fenRef.current = fen;

  const turnColor = useMemo<"white" | "black">(() => {
    try {
      return new Chess(fen).turn() === "w" ? "white" : "black";
    } catch {
      return "white";
    }
  }, [fen]);

  const inCheck = useMemo(() => {
    try {
      return new Chess(fen).inCheck();
    } catch {
      return false;
    }
  }, [fen]);

  const commitMove = useCallback(
    (from: Square, to: Square, promotion?: "q" | "r" | "b" | "n") => {
      try {
        const chess = new Chess(fenRef.current);
        const result = chess.move({ from, to, promotion });
        if (!result) return;
        onMoveRef.current?.({
          from,
          to,
          promotion,
          san: result.san,
          uci: `${from}${to}${promotion ?? ""}`,
          fen: chess.fen(),
        });
      } catch {
        // snap back via effect sync
        apiRef.current?.set({ fen: fenRef.current });
      }
    },
    [],
  );

  const handleUserMove = useCallback(
    (orig: Key, dest: Key) => {
      const from = orig as Square;
      const to = dest as Square;
      try {
        const chess = new Chess(fenRef.current);
        const piece = chess.get(from);
        const isPromotion =
          piece?.type === "p" &&
          ((piece.color === "w" && to[1] === "8") ||
            (piece.color === "b" && to[1] === "1"));

        if (isPromotion) {
          setPendingPromotion({ from, to, color: piece.color });
          return;
        }
        commitMove(from, to);
      } catch {
        apiRef.current?.set({ fen: fenRef.current });
      }
    },
    [commitMove],
  );

  const mergedShapes = useMemo<DrawShape[]>(() => {
    const combined = [...arrows, ...userArrows];
    return combined.map((a) => ({
      orig: a.orig,
      dest: a.dest,
      brush: a.brush ?? "green",
    }));
  }, [arrows, userArrows]);

  // Mount Chessground once
  useEffect(() => {
    if (!boardRef.current) return;
    const api = Chessground(boardRef.current, {
      fen,
      orientation,
      coordinates: true,
      animation: { enabled: true, duration: 180 },
      draggable: { enabled: true, showGhost: true },
      selectable: { enabled: true },
      drawable: { enabled: true, visible: true, autoShapes: mergedShapes },
      events: {
        move: handleUserMove,
      },
    });
    apiRef.current = api;
    return () => {
      api.destroy();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Chessground config whenever props or user-drawn arrows change
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const dests = interactive && !drawMode ? computeLegalDests(fen) : new Map();
    const movableColor: ChessgroundConfig["movable"] =
      interactive && !drawMode
        ? {
            free: false,
            color: allowedColor,
            dests,
            showDests: true,
          }
        : {
            free: false,
            color: undefined,
            dests: new Map(),
            showDests: false,
          };

    api.set({
      fen,
      orientation,
      turnColor,
      check: inCheck,
      lastMove,
      movable: movableColor,
      drawable: {
        enabled: true,
        visible: true,
        autoShapes: mergedShapes,
      },
    });
  }, [
    fen,
    orientation,
    turnColor,
    inCheck,
    lastMove,
    interactive,
    allowedColor,
    drawMode,
    mergedShapes,
    resetNonce,
  ]);

  // Clear user-drawn arrows when position changes
  useEffect(() => {
    setUserArrows([]);
    setDrawStart(null);
    setPendingPromotion(null);
  }, [fen]);

  const handleDrawPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    e.preventDefault();
    const sq = pointerEventToSquare(e, orientation);
    if (sq) setDrawStart(sq);
  };

  const handleDrawPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drawMode || !drawStart) return;
    e.preventDefault();
    const endSq = pointerEventToSquare(e, orientation);
    if (!endSq) {
      setDrawStart(null);
      return;
    }

    const newArrow: BoardArrow =
      endSq === drawStart
        ? { orig: drawStart, brush: "yellow" }
        : { orig: drawStart, dest: endSq, brush: "blue" };

    setUserArrows((prev) => {
      const existsIdx = prev.findIndex(
        (a) => a.orig === newArrow.orig && a.dest === newArrow.dest,
      );
      if (existsIdx >= 0) {
        return prev.filter((_, idx) => idx !== existsIdx);
      }
      return [...prev, newArrow];
    });
    setDrawStart(null);
  };

  const badgePos = moveBadge
    ? squareToPercentCoords(moveBadge.square, orientation)
    : null;

  return (
    <div className="flex w-full flex-col gap-2">
      <div
        data-testid="chess-board-container"
        className={`relative aspect-square w-full overflow-hidden rounded-[3px] shadow-[0_1px_2px_rgb(40_25_10/0.25),0_8px_24px_-12px_rgb(40_25_10/0.45)] ring-1 ring-black/20 board-touch-lock cg-theme-${theme}`}
      >
        <div ref={boardRef} className="h-full w-full" />

        {/* Touch Arrow-Drawing Overlay for Phone & iPad calculation */}
        {drawMode && (
          <div
            data-testid="touch-arrow-overlay"
            onPointerDown={handleDrawPointerDown}
            onPointerUp={handleDrawPointerUp}
            className="absolute inset-0 z-20 cursor-crosshair bg-accent/5 ring-2 ring-inset ring-accent/60"
            aria-label="Touch arrow drawing canvas"
          />
        )}

        {/* Move Quality Badge Overlay */}
        {moveBadge && badgePos && (
          <div
            data-testid="move-quality-badge"
            title={moveBadge.label ?? moveBadge.symbol}
            className="pointer-events-none absolute z-10 flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-md ring-2 ring-white/90"
            style={{
              backgroundColor: moveBadge.color,
              left: `calc(${badgePos.leftPercent}% + 12.5% - 14px)`,
              top: `calc(${badgePos.topPercent}% - 4px)`,
            }}
          >
            {moveBadge.symbol}
          </div>
        )}

        {/* Touch-Friendly Promotion Modal (>= 44px targets) */}
        {pendingPromotion && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose promotion piece"
            className="absolute inset-0 z-30 flex items-center justify-center bg-paper/70 p-4 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface p-4 shadow-xl">
              <p className="font-serif text-base font-semibold text-ink">
                Promote pawn
              </p>
              <div className="grid grid-cols-4 gap-2">
                {PROMOTION_CHOICES.map((choice) => (
                  <button
                    key={choice.piece}
                    type="button"
                    aria-label={`Promote to ${choice.label}`}
                    onClick={() => {
                      const pending = pendingPromotion;
                      setPendingPromotion(null);
                      commitMove(pending.from, pending.to, choice.piece);
                    }}
                    className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-md border border-line-strong bg-transparent text-2xl text-ink transition hover:border-accent hover:bg-sunken active:scale-95"
                  >
                    <span>
                      {pendingPromotion.color === "w"
                        ? choice.glyphWhite
                        : choice.glyphBlack}
                    </span>
                    <span className="text-[10px] font-medium text-ink-2">
                      {choice.label}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingPromotion(null);
                  apiRef.current?.set({ fen: fenRef.current });
                }}
                className="min-h-11 rounded-md px-4 text-xs font-medium text-ink-3 hover:text-ink-2"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Touch Arrow-Drawing Toolbar (optional, especially helpful on iPhone/iPad) */}
      {showDrawToggle && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-pressed={drawMode}
            onClick={() => setDrawMode((prev) => !prev)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3.5 text-xs font-semibold transition ${
              drawMode
                ? "border-accent/70 bg-accent/20 text-accent"
                : "border-line-strong bg-surface text-ink-2 hover:bg-sunken"
            }`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>
              {drawMode ? "Drawing arrows — tap to stop" : "Draw arrows"}
            </span>
          </button>

          {userArrows.length > 0 && (
            <button
              type="button"
              onClick={() => setUserArrows([])}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-ink-2 hover:bg-sunken"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

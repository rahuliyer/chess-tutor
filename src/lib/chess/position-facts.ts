import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export interface HangingPiece {
  square: Square;
  piece: PieceSymbol;
  pieceName: string;
  color: Color;
  value: number;
  attackers: number;
  defenders: number;
}

export interface KingSafetySummary {
  kingSquare: Square | null;
  inCheck: boolean;
  canCastleKingside: boolean;
  canCastleQueenside: boolean;
  hasCastledLikely: boolean;
  backRankVulnerable: boolean;
}

export interface OpeningPrinciplesSummary {
  centerPawnsControlled: number;
  developedMinorPiecesWhite: number;
  developedMinorPiecesBlack: number;
  queenMovedEarlyWhite: boolean;
  queenMovedEarlyBlack: boolean;
}

export interface PositionFacts {
  fen: string;
  turn: Color;
  moveNumber: number;
  inCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  materialWhite: number;
  materialBlack: number;
  materialBalance: number;
  hangingPieces: HangingPiece[];
  legalCastleMoves: string[];
  enPassantMoves: string[];
  legalChecks: string[];
  legalCaptures: string[];
  kingSafety: {
    w: KingSafetySummary;
    b: KingSafetySummary;
  };
  openingPrinciples: OpeningPrinciplesSummary;
}

const CENTER_SQUARES: Square[] = ["d4", "e4", "d5", "e5"];

function computeKingSafety(chess: Chess, color: Color): KingSafetySummary {
  const board = chess.board();
  let kingSquare: Square | null = null;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r]?.[f];
      if (cell && cell.type === "k" && cell.color === color) {
        kingSquare = cell.square;
        break;
      }
    }
    if (kingSquare) break;
  }

  const rights = chess.getCastlingRights(color);
  const homeRank = color === "w" ? "1" : "8";
  const shieldRank = color === "w" ? "2" : "7";
  const hasCastledLikely =
    kingSquare === (`g${homeRank}` as Square) ||
    kingSquare === (`c${homeRank}` as Square);

  let backRankVulnerable = false;
  if (kingSquare && kingSquare[1] === homeRank) {
    const fileCode = kingSquare.charCodeAt(0);
    const adjacentFiles = [fileCode - 1, fileCode, fileCode + 1]
      .filter((code) => code >= 97 && code <= 104)
      .map((code) => String.fromCharCode(code));

    const boxedInByOwnPawns = adjacentFiles.every((file) => {
      const piece = chess.get(`${file}${shieldRank}` as Square);
      return piece?.color === color && piece.type === "p";
    });
    backRankVulnerable = boxedInByOwnPawns;
  }

  return {
    kingSquare,
    inCheck: chess.turn() === color && chess.inCheck(),
    canCastleKingside: rights.k,
    canCastleQueenside: rights.q,
    hasCastledLikely,
    backRankVulnerable,
  };
}

function countDevelopedMinorPieces(chess: Chess, color: Color): number {
  const homeRank = color === "w" ? "1" : "8";
  const startingSquares: Array<{ sq: Square; type: PieceSymbol }> = [
    { sq: `b${homeRank}` as Square, type: "n" },
    { sq: `g${homeRank}` as Square, type: "n" },
    { sq: `c${homeRank}` as Square, type: "b" },
    { sq: `f${homeRank}` as Square, type: "b" },
  ];

  let developed = 0;
  for (const item of startingSquares) {
    const piece = chess.get(item.sq);
    if (!piece || piece.color !== color || piece.type !== item.type) {
      developed += 1;
    }
  }
  return developed;
}

export function extractPositionFacts(fen: string): PositionFacts {
  const chess = new Chess(fen);
  const board = chess.board();
  let materialWhite = 0;
  let materialBlack = 0;
  const hangingPieces: HangingPiece[] = [];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r]?.[f];
      if (!cell) continue;
      const val = PIECE_VALUES[cell.type];
      if (cell.color === "w") {
        materialWhite += val;
      } else {
        materialBlack += val;
      }

      if (cell.type !== "k") {
        const enemyColor: Color = cell.color === "w" ? "b" : "w";
        const attackers = chess.attackers(cell.square, enemyColor);
        const defenders = chess.attackers(cell.square, cell.color);

        const hasCheaperAttacker = attackers.some((sq) => {
          const attackerPiece = chess.get(sq);
          return (
            attackerPiece != null && PIECE_VALUES[attackerPiece.type] < val
          );
        });

        const isUndefendedAndAttacked =
          attackers.length > 0 && defenders.length === 0;
        const isOutnumbered =
          attackers.length > defenders.length && attackers.length > 0;

        if (isUndefendedAndAttacked || hasCheaperAttacker || isOutnumbered) {
          hangingPieces.push({
            square: cell.square,
            piece: cell.type,
            pieceName: PIECE_NAMES[cell.type],
            color: cell.color,
            value: val,
            attackers: attackers.length,
            defenders: defenders.length,
          });
        }
      }
    }
  }

  hangingPieces.sort((a, b) => b.value - a.value);

  const verboseMoves = chess.moves({ verbose: true });
  const legalCastleMoves = verboseMoves
    .filter((m) => m.isKingsideCastle() || m.isQueensideCastle())
    .map((m) => m.san);
  const enPassantMoves = verboseMoves
    .filter((m) => m.isEnPassant())
    .map((m) => m.san);
  const legalChecks = verboseMoves
    .filter((m) => m.san.includes("+") || m.san.includes("#"))
    .map((m) => m.san)
    .slice(0, 12);
  const legalCaptures = verboseMoves
    .filter((m) => m.isCapture())
    .map((m) => m.san)
    .slice(0, 12);

  let centerPawnsControlled = 0;
  for (const sq of CENTER_SQUARES) {
    const p = chess.get(sq);
    if (p && p.type === "p") {
      centerPawnsControlled += 1;
    }
  }

  const whiteQueenHome = chess.get("d1");
  const blackQueenHome = chess.get("d8");
  const moveNumber = chess.moveNumber();

  return {
    fen: chess.fen(),
    turn: chess.turn(),
    moveNumber,
    inCheck: chess.inCheck(),
    isCheckmate: chess.isCheckmate(),
    isStalemate: chess.isStalemate(),
    isDraw: chess.isDraw(),
    materialWhite,
    materialBlack,
    materialBalance: materialWhite - materialBlack,
    hangingPieces,
    legalCastleMoves,
    enPassantMoves,
    legalChecks,
    legalCaptures,
    kingSafety: {
      w: computeKingSafety(chess, "w"),
      b: computeKingSafety(chess, "b"),
    },
    openingPrinciples: {
      centerPawnsControlled,
      developedMinorPiecesWhite: countDevelopedMinorPieces(chess, "w"),
      developedMinorPiecesBlack: countDevelopedMinorPieces(chess, "b"),
      queenMovedEarlyWhite:
        moveNumber <= 8 &&
        !(whiteQueenHome?.color === "w" && whiteQueenHome.type === "q"),
      queenMovedEarlyBlack:
        moveNumber <= 8 &&
        !(blackQueenHome?.color === "b" && blackQueenHome.type === "q"),
    },
  };
}

/**
 * Verifies a FEN is both syntactically valid in chess.js AND strictly legal:
 * both kings exist and the side NOT to move is not already in check.
 */
export function assertStrictlyLegalFen(fen: string): Chess {
  const chess = new Chess(fen);
  const board = chess.board();
  let whiteKing: Square | null = null;
  let blackKing: Square | null = null;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r]?.[f];
      if (!cell || cell.type !== "k") continue;
      if (cell.color === "w") whiteKing = cell.square;
      else blackKing = cell.square;
    }
  }

  if (!whiteKing || !blackKing) {
    throw new Error(`Illegal FEN (missing king): ${fen}`);
  }

  const mover = chess.turn();
  const opponentKing = mover === "w" ? blackKing : whiteKing;
  if (chess.isAttacked(opponentKing, mover)) {
    throw new Error(
      `Illegal FEN (opponent king on ${opponentKing} is already in check on ${mover}'s turn): ${fen}`
    );
  }

  return chess;
}

/**
 * Converts a sequence of UCI moves (e.g. ["e2e4", "e7e5", "g1f3"]) into SAN
 * strings grounded against a starting FEN using chess.js.
 */
export function uciLineToSan(fen: string, uciMoves: string[]): string[] {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];

  for (const uci of uciMoves) {
    if (uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const move = chess.move({ from, to, promotion });
      if (!move) break;
      sanMoves.push(move.san);
    } catch {
      break;
    }
  }

  return sanMoves;
}

/**
 * Formats a SAN principal variation with move numbers starting from the FEN's
 * current move number and side to move.
 */
export function formatPvAsNumberedSan(fen: string, uciMoves: string[]): string {
  const chess = new Chess(fen);
  const sanMoves = uciLineToSan(fen, uciMoves);
  if (sanMoves.length === 0) return "";

  let moveNum = chess.moveNumber();
  let side: Color = chess.turn();
  const tokens: string[] = [];

  for (let i = 0; i < sanMoves.length; i++) {
    const san = sanMoves[i]!;
    if (side === "w") {
      tokens.push(`${moveNum}. ${san}`);
      side = "b";
    } else {
      if (i === 0) {
        tokens.push(`${moveNum}... ${san}`);
      } else {
        tokens.push(san);
      }
      moveNum += 1;
      side = "w";
    }
  }

  return tokens.join(" ");
}

/**
 * Detects simple, deterministic tactical tags on a single move from `fen`.
 */
export function detectMoveMotifs(fen: string, moveUciOrSan: string): string[] {
  const chess = new Chess(fen);
  let move;
  try {
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(moveUciOrSan)) {
      move = chess.move({
        from: moveUciOrSan.slice(0, 2),
        to: moveUciOrSan.slice(2, 4),
        promotion: moveUciOrSan[4],
      });
    } else {
      move = chess.move(moveUciOrSan);
    }
  } catch {
    return [];
  }

  if (!move) return [];

  const motifs = new Set<string>();
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    motifs.add("castling");
  }
  if (move.isEnPassant()) {
    motifs.add("en_passant");
  }
  if (move.isPromotion()) {
    motifs.add("promotion");
  }
  if (chess.isCheckmate()) {
    motifs.add("checkmate");
  } else if (chess.inCheck()) {
    motifs.add("check");
  }
  if (move.isCapture()) {
    motifs.add("capture");
  }

  // Detect simple fork: moved piece now attacks >= 2 enemy non-pawn pieces (or king + piece)
  const moverColor = move.color;
  const enemyColor: Color = moverColor === "w" ? "b" : "w";
  const movedSq = move.to;
  let highValueTargets = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r]?.[f];
      if (!cell || cell.color !== enemyColor) continue;
      if (cell.type === "p") continue;
      const attackers = chess.attackers(cell.square, moverColor);
      if (attackers.includes(movedSq)) {
        highValueTargets += 1;
      }
    }
  }
  if (highValueTargets >= 2) {
    motifs.add("fork");
  }

  return Array.from(motifs);
}

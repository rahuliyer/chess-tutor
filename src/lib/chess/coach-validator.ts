import { Chess } from "chess.js";

/**
 * Matches SAN move tokens in prose or inline code, e.g.:
 * O-O, O-O-O, Nf3, Bxe5+, Qxd8#, exd5, e8=Q+, R1e2, Nbd2
 */
const SAN_TOKEN_REGEX =
  /(?<![A-Za-z0-9])(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)(?![A-Za-z0-9=])/g;

/**
 * Matches numbered variation sequences like "14. Bxf7+! Kxf7 15. Ng5+" or "1... e5 2. Nf3".
 */
const VARIATION_REGEX =
  /\b\d+\.(?:\.\.)?\s*(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)[!?]{0,2}(?:\s+(?:\d+\.(?:\.\.)?\s*)?(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)[!?]{0,2})+/g;

export interface CoachValidationResult {
  valid: boolean;
  checkedSingleMoves: string[];
  legalMoves: string[];
  illegalMoves: string[];
  invalidVariations: string[];
}

function stripAnnotationGlyphs(token: string): string {
  return token.replace(/[!?]+$/, "");
}

/**
 * Determines whether a token is plausibly intended as a chess move rather than
 * a bare board square reference (like "on e4" or "square f7").
 */
function isBareSquareMention(text: string, matchIndex: number, token: string): boolean {
  if (!/^[a-h][1-8]$/.test(token)) return false;
  const preceding = text.slice(Math.max(0, matchIndex - 32), matchIndex).toLowerCase();

  // Explicit pawn-move instructions ("advance your pawn to e5", "push a pawn to d5", "move your pawn to e5")
  // must be validated as pawn moves, not skipped as square references.
  if (/\b(?:pawn|push|advance)\b[^.?!,;:]{0,16}\bto\s+`?$/.test(preceding)) {
    return false;
  }

  return /\b(on|at|from|square|squares|file|rank|diagonal|outpost|weak|control|controls|defend|defends|protect|protects|attack|attacks|target|targets|the)\s+`?$/.test(
    preceding
  ) || /\b(?:knight|bishop|rook|queen|king)\s+to\s+`?$/.test(preceding);
}

/**
 * Deterministically validates SAN moves and numbered variations cited by the LLM Coach
 * against `chess.js` on the given position FEN (plus optional allowed contextual moves,
 * such as a just-played move or moves along verified Stockfish PVs).
 */
export function validateCoachResponseMoves(
  fen: string,
  responseText: string,
  allowedContextualSan: string[] = []
): CoachValidationResult {
  const chess = new Chess(fen);
  const legalNowSet = new Set(chess.moves());
  const contextualSet = new Set(
    allowedContextualSan.map((m) => stripAnnotationGlyphs(m.trim()))
  );

  const invalidVariations: string[] = [];
  const validVariationSpans: Array<{ start: number; end: number }> = [];

  // 1. Validate explicit numbered variation sequences ply-by-ply
  for (const match of responseText.matchAll(VARIATION_REGEX)) {
    const variation = match[0];
    const start = match.index ?? 0;
    const end = start + variation.length;
    const tokens = variation
      .replace(/\b\d+\.(?:\.\.)?/g, " ")
      .split(/\s+/)
      .map((t) => stripAnnotationGlyphs(t.trim()))
      .filter(Boolean);

    if (tokens.length < 2) continue;

    const sim = new Chess(fen);
    let ok = true;
    for (const tok of tokens) {
      try {
        const res = sim.move(tok);
        if (!res) {
          ok = false;
          break;
        }
      } catch {
        ok = false;
        break;
      }
    }
    if (ok) {
      validVariationSpans.push({ start, end });
    } else {
      invalidVariations.push(variation.trim());
    }
  }

  // 2. Validate standalone SAN move citations outside validated variation spans
  const checkedSingleMoves: string[] = [];
  const legalMoves: string[] = [];
  const illegalMoves: string[] = [];

  for (const match of responseText.matchAll(SAN_TOKEN_REGEX)) {
    const rawToken = match[1];
    if (!rawToken) continue;
    const token = stripAnnotationGlyphs(rawToken);
    const matchIndex = match.index ?? 0;

    const insideValidVariation = validVariationSpans.some(
      (span) => matchIndex >= span.start && matchIndex < span.end
    );
    if (insideValidVariation) {
      if (!legalMoves.includes(token)) legalMoves.push(token);
      continue;
    }

    if (isBareSquareMention(responseText, matchIndex, token)) {
      continue;
    }

    checkedSingleMoves.push(token);
    if (legalNowSet.has(token) || contextualSet.has(token)) {
      if (!legalMoves.includes(token)) legalMoves.push(token);
    } else {
      const matchesIgnoringCheck = Array.from(legalNowSet).some(
        (m) => m.replace(/[+#]$/, "") === token.replace(/[+#]$/, "")
      );
      if (matchesIgnoringCheck) {
        if (!legalMoves.includes(token)) legalMoves.push(token);
      } else if (!illegalMoves.includes(token)) {
        illegalMoves.push(token);
      }
    }
  }

  return {
    valid: illegalMoves.length === 0 && invalidVariations.length === 0,
    checkedSingleMoves,
    legalMoves,
    illegalMoves,
    invalidVariations,
  };
}

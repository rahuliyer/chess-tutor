import { Chess } from "chess.js";
import { ALL_LESSONS, ALL_PUZZLES } from "../src/content";
import { scoreToEffectiveCp, type EngineScore } from "../src/lib/chess/eval-utils";
import { StockfishNodeEngine } from "../src/lib/engine/stockfish-node";

interface AuditFailure {
  id: string;
  kind: "puzzle" | "lesson_find_best";
  fen: string;
  expected: string[];
  reason: string;
  engineTop1?: string;
  engineTop2?: string;
}

function moverScore(score: EngineScore, turn: "w" | "b"): {
  cp: number;
  mateIn: number | null;
} {
  const sign = turn === "w" ? 1 : -1;
  if (score.mate !== null) {
    const signedMate = score.mate * sign;
    return {
      cp: signedMate > 0 ? 10000 - signedMate * 10 : -10000 - signedMate * 10,
      mateIn: signedMate,
    };
  }
  return { cp: scoreToEffectiveCp(score) * sign, mateIn: null };
}

function applyUci(chess: Chess, uci: string) {
  return chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  });
}

async function main() {
  const engine = new StockfishNodeEngine();
  const failures: AuditFailure[] = [];
  const depth = process.env.VERIFY_PUZZLES_DEPTH
    ? Number(process.env.VERIFY_PUZZLES_DEPTH)
    : 12;

  try {
    await engine.init();

    // 1. Audit all curated puzzles
    for (const puzzle of ALL_PUZZLES) {
      const chess = new Chess(puzzle.fen);
      const turn = chess.turn();
      const firstMove = puzzle.solutionMoves[0]!;

      const evalRes = await engine.evaluatePosition(puzzle.fen, {
        depth,
        multiPv: 2,
      });

      const line1 = evalRes.lines[0];
      const line2 = evalRes.lines[1];
      if (!line1) {
        failures.push({
          id: puzzle.id,
          kind: "puzzle",
          fen: puzzle.fen,
          expected: [firstMove],
          reason: "Stockfish returned no PV line",
        });
        continue;
      }

      const top1Move = line1.pv[0]!;
      const top1Eval = moverScore(line1.score, turn);
      const top2Eval = line2 ? moverScore(line2.score, turn) : null;
      const top1Desc = `${top1Move} (cp=${top1Eval.cp}, mate=${top1Eval.mateIn})`;
      const top2Desc = line2
        ? `${line2.pv[0]} (cp=${top2Eval!.cp}, mate=${top2Eval!.mateIn})`
        : "none";

      if (top1Move !== firstMove) {
        failures.push({
          id: puzzle.id,
          kind: "puzzle",
          fen: puzzle.fen,
          expected: [firstMove],
          reason: `Authored move ${firstMove} is not Stockfish #1 (${top1Move})`,
          engineTop1: top1Desc,
          engineTop2: top2Desc,
        });
        continue;
      }

      if (puzzle.goal === "mate") {
        if (top1Eval.mateIn === null || top1Eval.mateIn <= 0) {
          failures.push({
            id: puzzle.id,
            kind: "puzzle",
            fen: puzzle.fen,
            expected: [firstMove],
            reason: `Goal is mate, but #1 move does not force mate`,
            engineTop1: top1Desc,
            engineTop2: top2Desc,
          });
          continue;
        }
        if (
          top2Eval &&
          top2Eval.mateIn !== null &&
          top2Eval.mateIn > 0 &&
          top2Eval.mateIn <= top1Eval.mateIn
        ) {
          failures.push({
            id: puzzle.id,
            kind: "puzzle",
            fen: puzzle.fen,
            expected: [firstMove],
            reason: `Ambiguous mate (cooked): alternative ${line2?.pv[0]} also mates in ${top2Eval.mateIn}`,
            engineTop1: top1Desc,
            engineTop2: top2Desc,
          });
          continue;
        }
      } else if (puzzle.goal === "win") {
        if (top1Eval.cp < 150 && (top1Eval.mateIn === null || top1Eval.mateIn <= 0)) {
          failures.push({
            id: puzzle.id,
            kind: "puzzle",
            fen: puzzle.fen,
            expected: [firstMove],
            reason: `Goal is win, but #1 eval is only ${top1Eval.cp}cp`,
            engineTop1: top1Desc,
            engineTop2: top2Desc,
          });
          continue;
        }
        if (top2Eval && top1Eval.cp - top2Eval.cp < 80) {
          failures.push({
            id: puzzle.id,
            kind: "puzzle",
            fen: puzzle.fen,
            expected: [firstMove],
            reason: `Ambiguous win (cooked): gap between #1 and #2 is only ${top1Eval.cp - top2Eval.cp}cp`,
            engineTop1: top1Desc,
            engineTop2: top2Desc,
          });
          continue;
        }
      } else if (puzzle.goal === "draw") {
        if (Math.abs(top1Eval.cp) > 80) {
          failures.push({
            id: puzzle.id,
            kind: "puzzle",
            fen: puzzle.fen,
            expected: [firstMove],
            reason: `Goal is draw, but #1 eval is ${top1Eval.cp}cp`,
            engineTop1: top1Desc,
            engineTop2: top2Desc,
          });
          continue;
        }
      }

      // Check follow-up player moves in multi-move puzzles (indices 2, 4, ...)
      const sim = new Chess(puzzle.fen);
      for (let i = 0; i < puzzle.solutionMoves.length; i++) {
        const uci = puzzle.solutionMoves[i]!;
        if (i > 0 && i % 2 === 0) {
          const followEval = await engine.evaluatePosition(sim.fen(), {
            depth,
            multiPv: 1,
          });
          if (followEval.bestMove && followEval.bestMove !== uci) {
            failures.push({
              id: puzzle.id,
              kind: "puzzle",
              fen: sim.fen(),
              expected: [uci],
              reason: `Follow-up ply ${i + 1} (${uci}) differs from Stockfish #1 (${followEval.bestMove})`,
              engineTop1: followEval.bestMove,
            });
            break;
          }
        }
        applyUci(sim, uci);
      }
    }

    // 2. Audit all `find_best` lesson steps
    let lessonStepsChecked = 0;
    for (const lesson of ALL_LESSONS) {
      for (const step of lesson.steps) {
        if (step.type !== "find_best") continue;
        lessonStepsChecked += 1;
        const expected = step.expectedMoves ?? [];
        const evalRes = await engine.evaluatePosition(step.fen, {
          depth,
          multiPv: 2,
        });
        const top1Move = evalRes.lines[0]?.pv[0];
        if (!top1Move || !expected.includes(top1Move)) {
          failures.push({
            id: `${lesson.id}/${step.id}`,
            kind: "lesson_find_best",
            fen: step.fen,
            expected,
            reason: `Stockfish #1 move (${top1Move}) is not in expectedMoves [${expected.join(", ")}]`,
            engineTop1: top1Move,
            engineTop2: evalRes.lines[1]?.pv[0],
          });
        }
      }
    }

    if (failures.length > 0) {
      console.error(
        `\nStockfish Curriculum Audit FAILED (${failures.length} issues across ${ALL_PUZZLES.length} puzzles and ${lessonStepsChecked} find_best lesson steps):\n`
      );
      for (const f of failures) {
        console.error(
          `  - [${f.kind}] ${f.id}: ${f.reason}\n      expected=${f.expected.join(",")} | top1=${f.engineTop1 ?? "n/a"} | top2=${f.engineTop2 ?? "n/a"}`
        );
      }
      process.exitCode = 1;
    } else {
      console.log(
        `Stockfish Curriculum Audit PASSED: ${ALL_PUZZLES.length} puzzles and ${lessonStepsChecked} find_best lesson steps verified optimal and unambiguous (depth=${depth}).`
      );
    }
  } finally {
    await engine.quit();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

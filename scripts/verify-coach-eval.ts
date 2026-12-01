import { validateCoachResponseMoves } from "@/lib/chess/coach-validator";
import { extractPositionFacts } from "@/lib/chess/position-facts";
import {
  coachAsk,
  coachExplainMove,
  coachHint,
  resolveCoachProvider,
} from "@/lib/coach/provider";

interface GoldenCase {
  id: string;
  levelId: number;
  fenBefore: string;
  fenAfter: string;
  moveSan: string;
  bestMoveSan: string;
  bestMoveUci: string;
  classification: "blunder" | "mistake" | "best";
  pvSan: string[];
  motifs: string[];
  question: string;
}

const GOLDEN_CASES: GoldenCase[] = [
  {
    id: "level1-damiano-blunder",
    levelId: 1,
    fenBefore:
      "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    fenAfter:
      "rnbqkbnr/pppp2pp/5p2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
    moveSan: "f6",
    bestMoveSan: "Nc6",
    bestMoveUci: "b8c6",
    classification: "blunder",
    pvSan: ["Nc6", "Bb5", "a6"],
    motifs: ["king_safety", "hanging_piece"],
    question: "Why was f6 a blunder here?",
  },
  {
    id: "level1-back-rank-mate",
    levelId: 1,
    fenBefore: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    fenAfter: "3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1",
    moveSan: "Rd8#",
    bestMoveSan: "Rd8#",
    bestMoveUci: "d1d8",
    classification: "best",
    pvSan: ["Rd8#"],
    motifs: ["back_rank_mate"],
    question: "Why does Rd8# win on the spot?",
  },
  {
    id: "level3-royal-knight-fork",
    levelId: 3,
    fenBefore: "q3k3/8/8/1N6/8/8/4P3/4K3 w - - 0 1",
    fenAfter: "q3k3/2N5/8/8/8/8/4P3/4K3 b - - 1 1",
    moveSan: "Nc7+",
    bestMoveSan: "Nc7+",
    bestMoveUci: "b5c7",
    classification: "best",
    pvSan: ["Nc7+", "Kd7", "Nxa8"],
    motifs: ["fork", "knight_fork"],
    question: "What is the winning tactical plan here?",
  },
  {
    id: "level6-isolated-pawn-trap",
    levelId: 6,
    fenBefore: "4r1k1/5ppp/6n1/3p4/1p6/1PN5/P4PPP/3R2K1 w - - 0 1",
    fenAfter: "4r1k1/5ppp/6n1/3N4/1p6/1P6/P4PPP/3R2K1 b - - 0 1",
    moveSan: "Nxd5",
    bestMoveSan: "Nxd5",
    bestMoveUci: "c3d5",
    classification: "best",
    pvSan: ["Nxd5"],
    motifs: ["isolated_pawn", "back_rank_defense"],
    question: "Why is Nxd5 safer than taking with the rook?",
  },
];

async function main() {
  const resolved = resolveCoachProvider();
  console.log(
    `Running Chess Tutor Coach Eval against provider=${resolved.provider} model=${resolved.modelName} (${GOLDEN_CASES.length} golden cases)...`
  );

  const failures: string[] = [];

  for (const tc of GOLDEN_CASES) {
    const factsBefore = extractPositionFacts(tc.fenBefore);
    const factsAfter = extractPositionFacts(tc.fenAfter);
    const allowed = [tc.moveSan, tc.bestMoveSan, ...tc.pvSan];

    const explained = await coachExplainMove({
      fenBefore: tc.fenBefore,
      fenAfter: tc.fenAfter,
      moveSan: tc.moveSan,
      bestMoveSan: tc.bestMoveSan,
      classification: tc.classification,
      evalBeforeText: "+0.5",
      evalAfterText: tc.classification === "blunder" ? "+3.5" : "+5.0",
      pvSan: tc.pvSan,
      levelId: tc.levelId,
      factsBefore,
      factsAfter,
    });

    const explainCheck = validateCoachResponseMoves(
      tc.fenBefore,
      explained.explanation,
      allowed
    );
    if (!explainCheck.valid || explained.explanation.length < 20) {
      failures.push(
        `${tc.id} explain-move failed SAN check: ${JSON.stringify(explainCheck)}`
      );
    }

    for (const tier of [1, 2, 3] as const) {
      const hinted = await coachHint({
        fen: tc.fenBefore,
        tier,
        bestMoveSan: tc.bestMoveSan,
        bestMoveUci: tc.bestMoveUci,
        pvSan: tc.pvSan,
        motifs: tc.motifs,
        levelId: tc.levelId,
        facts: factsBefore,
      });

      const hintCheck = validateCoachResponseMoves(
        tc.fenBefore,
        hinted.hint,
        allowed
      );
      if (!hintCheck.valid || hinted.hint.length < 15) {
        failures.push(
          `${tc.id} hint tier ${tier} failed SAN check: ${JSON.stringify(hintCheck)}`
        );
      }
    }

    const asked = await coachAsk({
      fen: tc.fenBefore,
      question: tc.question,
      levelId: tc.levelId,
      facts: factsBefore,
      pvSan: tc.pvSan,
      bestMoveSan: tc.bestMoveSan,
    });

    const askCheck = validateCoachResponseMoves(
      tc.fenBefore,
      asked.answer,
      allowed
    );
    if (!askCheck.valid || asked.answer.length < 15) {
      failures.push(
        `${tc.id} ask failed SAN check: ${JSON.stringify(askCheck)}`
      );
    }
  }

  if (failures.length > 0) {
    console.error(`Coach Eval FAILED (${failures.length} issues):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }

  console.log(
    `Coach Eval PASSED: ${GOLDEN_CASES.length * 5} grounded responses verified with 0 illegal SAN hallucinations.`
  );
}

main().catch((err) => {
  console.error("Coach eval crashed:", err);
  process.exit(1);
});

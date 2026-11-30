import { describe, expect, it } from "vitest";
import {
  classifyMove,
  computeCentipawnLoss,
  computeGameAccuracySummary,
  formatEvalScore,
  scoreToWinProbability,
} from "../eval-utils";

describe("eval-utils", () => {
  it("maps centipawn and mate scores to bounded win probabilities", () => {
    expect(scoreToWinProbability({ cp: 0, mate: null })).toBeCloseTo(50, 1);
    expect(scoreToWinProbability({ cp: 300, mate: null })).toBeGreaterThan(70);
    expect(scoreToWinProbability({ cp: -300, mate: null })).toBeLessThan(30);
    expect(scoreToWinProbability({ cp: null, mate: 2 })).toBe(100);
    expect(scoreToWinProbability({ cp: null, mate: -1 })).toBe(0);
  });

  it("computes centipawn loss symmetrically for White and Black", () => {
    // White drops from +100cp to -200cp -> 300cp loss
    expect(
      computeCentipawnLoss(
        { cp: 100, mate: null },
        { cp: -200, mate: null },
        "w"
      )
    ).toBe(300);

    // Black drops from -150cp (good for Black) to +100cp (good for White) -> 250cp loss
    expect(
      computeCentipawnLoss(
        { cp: -150, mate: null },
        { cp: 100, mate: null },
        "b"
      )
    ).toBe(250);
  });

  it("classifies best, inaccuracy, mistake, and blunder accurately", () => {
    expect(
      classifyMove(
        { cp: 50, mate: null },
        { cp: 45, mate: null },
        "w",
        "e2e4",
        "e2e4"
      )
    ).toBe("best");

    expect(
      classifyMove({ cp: 50, mate: null }, { cp: -40, mate: null }, "w")
    ).toBe("inaccuracy");

    expect(
      classifyMove({ cp: 50, mate: null }, { cp: -110, mate: null }, "w")
    ).toBe("mistake");

    expect(
      classifyMove({ cp: 50, mate: null }, { cp: -320, mate: null }, "w")
    ).toBe("blunder");
  });

  it("formats eval scores and computes accuracy/ACPL summaries", () => {
    expect(formatEvalScore({ cp: 145, mate: null })).toBe("+1.5");
    expect(formatEvalScore({ cp: -60, mate: null })).toBe("-0.6");
    expect(formatEvalScore({ cp: null, mate: 3 })).toBe("M3");
    expect(formatEvalScore({ cp: null, mate: -2 })).toBe("-M2");

    const summary = computeGameAccuracySummary([
      { winDrop: 0, cpl: 0 },
      { winDrop: 2, cpl: 20 },
      { winDrop: 25, cpl: 300 },
    ]);
    expect(summary.accuracy).toBeGreaterThan(60);
    expect(summary.accuracy).toBeLessThan(90);
    expect(summary.acpl).toBeCloseTo(106.7, 1);
  });
});

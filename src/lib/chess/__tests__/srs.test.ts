import { describe, expect, it } from "vitest";
import { calculateNextReview, puzzleOutcomeToSrsQuality } from "../srs";

describe("SM-2 spaced repetition scheduler", () => {
  const fixedNow = new Date("2026-01-01T00:00:00.000Z");

  it("advances intervals across consecutive successful reviews", () => {
    const r1 = calculateNextReview(
      { easeFactor: 2.5, intervalDays: 0, repetitions: 0 },
      5,
      fixedNow
    );
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);
    expect(r1.easeFactor).toBe(2.6);

    const r2 = calculateNextReview(r1, 4, fixedNow);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = calculateNextReview(r2, 4, fixedNow);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBeGreaterThanOrEqual(15);
  });

  it("resets repetitions on failure and preserves minimum ease factor 1.3", () => {
    let state = { easeFactor: 1.4, intervalDays: 12, repetitions: 4 };
    for (let i = 0; i < 4; i++) {
      state = calculateNextReview(state, 0, fixedNow);
    }
    expect(state.repetitions).toBe(0);
    expect(state.intervalDays).toBe(1);
    expect(state.easeFactor).toBe(1.3);
  });

  it("maps puzzle attempt telemetry to SM-2 quality grades", () => {
    expect(
      puzzleOutcomeToSrsQuality({ solved: true, hintsUsed: 0, wrongAttempts: 0 })
    ).toBe(5);
    expect(
      puzzleOutcomeToSrsQuality({ solved: true, hintsUsed: 1, wrongAttempts: 0 })
    ).toBe(4);
    expect(
      puzzleOutcomeToSrsQuality({ solved: true, hintsUsed: 2, wrongAttempts: 2 })
    ).toBe(3);
    expect(
      puzzleOutcomeToSrsQuality({ solved: false, hintsUsed: 1, wrongAttempts: 1 })
    ).toBe(2);
  });
});

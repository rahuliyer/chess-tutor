export interface SrsCardState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
}

export interface SrsReviewResult extends SrsCardState {
  nextReviewAt: Date;
}

const MIN_EASE_FACTOR = 1.3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Pure SM-2 spaced repetition scheduler.
 * Quality scale (0..5):
 *   0-2: failed (reset repetitions & schedule next day)
 *   3:   solved with hints / struggle
 *   4:   solved cleanly
 *   5:   solved fast with zero hints
 */
export function calculateNextReview(
  current: SrsCardState,
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  now = new Date()
): SrsReviewResult {
  const prevEase = Number.isFinite(current.easeFactor)
    ? Math.max(MIN_EASE_FACTOR, current.easeFactor)
    : 2.5;
  const prevReps = Math.max(0, Math.floor(current.repetitions));
  const prevInterval = Math.max(0, Math.floor(current.intervalDays));

  let repetitions: number;
  let intervalDays: number;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    repetitions = prevReps + 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(prevInterval * prevEase));
    }
  }

  const nextEaseRaw =
    prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  const easeFactor = Number(
    Math.max(MIN_EASE_FACTOR, nextEaseRaw).toFixed(2)
  );

  const nextReviewAt = new Date(now.getTime() + intervalDays * MS_PER_DAY);

  return {
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt,
  };
}

/**
 * Maps puzzle solve telemetry into an SM-2 quality score (0..5).
 */
export function puzzleOutcomeToSrsQuality(params: {
  solved: boolean;
  hintsUsed: number;
  wrongAttempts: number;
}): 0 | 1 | 2 | 3 | 4 | 5 {
  if (!params.solved) {
    return params.wrongAttempts >= 2 ? 1 : 2;
  }
  if (params.hintsUsed === 0 && params.wrongAttempts === 0) {
    return 5;
  }
  if (params.hintsUsed <= 1 && params.wrongAttempts <= 1) {
    return 4;
  }
  return 3;
}

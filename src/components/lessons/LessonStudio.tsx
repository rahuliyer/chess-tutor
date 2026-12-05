"use client";

import type { Key } from "@lichess-org/chessground/types";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  ChessBoard,
  type BoardArrow,
  type BoardMoveEvent,
} from "@/components/board/ChessBoard";
import { CoachPanel } from "@/components/coach/CoachPanel";
import type { LessonStep } from "@/content/types";
import type {
  LessonWithProgress,
  LevelProgressSummary,
} from "@/lib/curriculum-progress";

interface LessonStudioProps {
  level: LevelProgressSummary;
  lesson: LessonWithProgress;
  prevLessonSlug: string | null;
  nextLessonSlug: string | null;
}

function uciToArrow(uci: string): BoardArrow | null {
  if (uci.length < 4) return null;
  return {
    orig: uci.slice(0, 2) as Key,
    dest: uci.slice(2, 4) as Key,
    brush: "green",
  };
}

export function LessonStudio({
  level,
  lesson,
  prevLessonSlug,
  nextLessonSlug,
}: LessonStudioProps) {
  const initialIndex = Math.min(
    lesson.currentStepIndex,
    Math.max(0, lesson.steps.length - 1),
  );

  const [stepIndex, setStepIndex] = useState(initialIndex);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(() => {
    const initial = new Set<number>();
    if (lesson.status === "completed") {
      lesson.steps.forEach((_, idx) => initial.add(idx));
    } else {
      for (let i = 0; i < initialIndex; i++) {
        initial.add(i);
      }
    }
    return initial;
  });
  const [lessonCompleted, setLessonCompleted] = useState(
    lesson.status === "completed",
  );
  const [boardFen, setBoardFen] = useState(lesson.steps[initialIndex].fen);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error" | "hint";
    text: string;
  } | null>(null);
  const [showHintArrow, setShowHintArrow] = useState(false);
  const [selectedQuizIndex, setSelectedQuizIndex] = useState<number | null>(
    null,
  );
  const [boardResetNonce, setBoardResetNonce] = useState(0);
  const [saving, setSaving] = useState(false);

  const step: LessonStep = lesson.steps[stepIndex];
  const isStepSolved = step.type === "explain" || completedSteps.has(stepIndex);
  const isLastStep = stepIndex === lesson.steps.length - 1;

  const maxUnlockedStep = useMemo(() => {
    if (lessonCompleted) return lesson.steps.length - 1;
    for (let i = 0; i < lesson.steps.length; i++) {
      const s = lesson.steps[i];
      if (s.type !== "explain" && !completedSteps.has(i)) {
        return i;
      }
    }
    return lesson.steps.length - 1;
  }, [completedSteps, lesson.steps, lessonCompleted]);

  const areAllRequiredStepsSolved = useCallback(
    (solvedSet: Set<number>) =>
      lesson.steps.every(
        (s, idx) => s.type === "explain" || solvedSet.has(idx),
      ),
    [lesson.steps],
  );

  const persistProgress = useCallback(
    async (nextStepIdx: number, completed: boolean) => {
      setSaving(true);
      try {
        await fetch(`/api/lessons/${encodeURIComponent(lesson.id)}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentStepIndex: nextStepIdx,
            completed,
          }),
        });
        window.dispatchEvent(new Event("chess-tutor:stats-updated"));
      } finally {
        setSaving(false);
      }
    },
    [lesson.id],
  );

  const goToStep = useCallback(
    (targetIdx: number, overrideMaxUnlocked?: number) => {
      const ceiling = overrideMaxUnlocked ?? maxUnlockedStep;
      const clamped = Math.max(
        0,
        Math.min(targetIdx, ceiling, lesson.steps.length - 1),
      );
      setStepIndex(clamped);
      setBoardFen(lesson.steps[clamped].fen);
      setLastMove(undefined);
      setFeedback(null);
      setShowHintArrow(false);
      setSelectedQuizIndex(null);
    },
    [lesson.steps, maxUnlockedStep],
  );

  const handleBoardMove = useCallback(
    (move: BoardMoveEvent) => {
      if (step.type !== "play_move" && step.type !== "find_best") return;
      if (completedSteps.has(stepIndex)) return;

      const expected = step.expectedMoves ?? [];
      const normalizedUci = move.uci.toLowerCase();
      const matched = expected.some(
        (exp) => exp.toLowerCase() === normalizedUci,
      );

      if (matched) {
        setBoardFen(move.fen);
        setLastMove([move.from as Key, move.to as Key]);
        setShowHintArrow(false);
        setFeedback({
          kind: "success",
          text:
            step.successMessage ??
            `Well done! ${move.san} is the exact move here.`,
        });

        const nextSolved = new Set(completedSteps);
        nextSolved.add(stepIndex);
        setCompletedSteps(nextSolved);

        const doneLesson = isLastStep && areAllRequiredStepsSolved(nextSolved);
        if (doneLesson) {
          setLessonCompleted(true);
        }
        void persistProgress(
          isLastStep ? stepIndex : stepIndex + 1,
          doneLesson,
        );
      } else {
        setFeedback({
          kind: "error",
          text:
            step.wrongMoveHint ??
            `${move.san} isn't the goal move here — try again or tap Hint!`,
        });
        // Reset board position cleanly back to step FEN
        setBoardFen(step.fen);
        setLastMove(undefined);
        setBoardResetNonce((n) => n + 1);
      }
    },
    [
      areAllRequiredStepsSolved,
      completedSteps,
      isLastStep,
      persistProgress,
      step,
      stepIndex,
    ],
  );

  const handleQuizSelect = useCallback(
    (optionIdx: number) => {
      if (step.type !== "quiz") return;
      setSelectedQuizIndex(optionIdx);
      if (optionIdx === step.correctOptionIndex) {
        setFeedback({
          kind: "success",
          text: "Correct! " + step.explanation,
        });
        const nextSolved = new Set(completedSteps);
        nextSolved.add(stepIndex);
        setCompletedSteps(nextSolved);

        const doneLesson = isLastStep && areAllRequiredStepsSolved(nextSolved);
        if (doneLesson) {
          setLessonCompleted(true);
        }
        void persistProgress(
          isLastStep ? stepIndex : stepIndex + 1,
          doneLesson,
        );
      } else {
        setFeedback({
          kind: "error",
          text: "Not quite — look closely at the board arrows and try another option.",
        });
      }
    },
    [
      areAllRequiredStepsSolved,
      completedSteps,
      isLastStep,
      persistProgress,
      step,
      stepIndex,
    ],
  );

  const handleContinue = useCallback(() => {
    const nextSolved = new Set(completedSteps);
    nextSolved.add(stepIndex);
    setCompletedSteps(nextSolved);

    if (isLastStep) {
      if (areAllRequiredStepsSolved(nextSolved)) {
        setLessonCompleted(true);
        void persistProgress(stepIndex, true);
      }
    } else {
      const nextIdx = stepIndex + 1;
      void persistProgress(nextIdx, lessonCompleted);
      goToStep(nextIdx, Math.max(maxUnlockedStep, nextIdx));
    }
  }, [
    areAllRequiredStepsSolved,
    completedSteps,
    goToStep,
    isLastStep,
    lessonCompleted,
    maxUnlockedStep,
    persistProgress,
    stepIndex,
  ]);

  const handleShowHint = useCallback(() => {
    setShowHintArrow(true);
    setFeedback({
      kind: "hint",
      text:
        step.wrongMoveHint ??
        "Follow the green arrow on the board to execute the target move.",
    });
  }, [step.wrongMoveHint]);

  const activeArrows = useMemo<BoardArrow[]>(() => {
    const base: BoardArrow[] = (step.arrows ?? []).map((a) => ({
      orig: a.orig as Key,
      dest: a.dest as Key | undefined,
      brush: a.brush ?? "green",
    }));

    if (
      showHintArrow &&
      step.expectedMoves &&
      step.expectedMoves.length > 0 &&
      !completedSteps.has(stepIndex)
    ) {
      const hintArrow = uciToArrow(step.expectedMoves[0]);
      if (hintArrow) {
        return [...base, hintArrow];
      }
    }
    return base;
  }, [completedSteps, showHintArrow, step, stepIndex]);

  const allowedColor = useMemo<"white" | "black">(() => {
    try {
      return new Chess(boardFen).turn() === "w" ? "white" : "black";
    } catch {
      return step.orientation;
    }
  }, [boardFen, step.orientation]);

  const boardInteractive =
    (step.type === "play_move" || step.type === "find_best") &&
    !completedSteps.has(stepIndex);

  return (
    <div className="flex flex-col gap-3 sm:gap-4">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/levels/${level.slug}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-3 transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Level {level.orderIndex}</span>
        </Link>

        <div className="flex items-baseline gap-3">
          <span className="font-serif text-base font-semibold text-ink">
            {lesson.title}
          </span>
          <span
            data-testid="lesson-step-counter"
            className="tabular text-xs text-ink-3"
          >
            Step {stepIndex + 1} / {lesson.steps.length}
          </span>
        </div>
      </div>

      {/* Step Progress Indicators (>= 44x44px touch targets) */}
      <div className="flex items-center gap-1.5" aria-label="Lesson steps">
        {lesson.steps.map((s, idx) => {
          const active = idx === stepIndex;
          const solved = completedSteps.has(idx);
          const locked = idx > maxUnlockedStep;
          return (
            <button
              key={s.id}
              type="button"
              disabled={locked}
              aria-current={active ? "step" : undefined}
              aria-label={`Go to step ${idx + 1}: ${s.title}${locked ? " (locked until previous step is solved)" : ""}`}
              onClick={() => goToStep(idx)}
              className="group flex min-h-11 min-w-11 flex-1 items-center py-4 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span
                className={`block w-full rounded-full transition-all ${
                  active
                    ? "h-1 bg-ink"
                    : solved
                      ? "h-1 bg-accent group-hover:bg-accent-strong"
                      : "h-px bg-line-strong group-hover:bg-ink-4"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Mobile Portrait Stacked / iPad Landscape & Desktop 2-Column Split */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,540px)_1fr] lg:items-start lg:gap-6">
        {/* Left/Top: Square Touch-Locked Chessboard */}
        <div className="mx-auto w-full max-w-[min(100%,40dvh)] sm:max-w-[min(100%,48dvh)] lg:max-w-none">
          <ChessBoard
            fen={boardFen}
            orientation={step.orientation}
            interactive={boardInteractive}
            allowedColor={allowedColor}
            lastMove={lastMove}
            arrows={activeArrows}
            showDrawToggle={true}
            resetNonce={boardResetNonce}
            onMove={handleBoardMove}
          />
        </div>

        {/* Right/Bottom: Step Card & Above-the-Fold Touch Controls */}
        <div className="flex flex-col gap-3">
          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="eyebrow !text-accent">
                  {step.type === "explain" && "Concept"}
                  {step.type === "play_move" && "Guided move"}
                  {step.type === "find_best" && "Find the best move"}
                  {step.type === "quiz" && "Quick check"}
                </span>

                {completedSteps.has(stepIndex) && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Solved
                  </span>
                )}
              </div>
            </div>

            <h1 className="text-xl leading-snug text-ink sm:text-[1.6rem]">
              {step.title}
            </h1>

            {/* Primary Action Bar placed above longer text so board + CTA remain above the fold on 390x844 phones */}
            <div
              data-testid="lesson-primary-controls"
              className="flex flex-wrap items-center gap-2"
            >
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex - 1)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md border border-line-strong bg-transparent px-3 text-xs font-semibold text-ink-2 hover:bg-sunken"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Prev</span>
                </button>
              )}

              {(step.type === "play_move" || step.type === "find_best") &&
                !completedSteps.has(stepIndex) && (
                  <>
                    <button
                      type="button"
                      data-testid="lesson-hint-button"
                      onClick={handleShowHint}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-warn/40 bg-warn/10 px-3.5 text-xs font-semibold text-warn hover:bg-warn/20"
                    >
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      <span>Hint</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setBoardFen(step.fen);
                        setLastMove(undefined);
                        setFeedback(null);
                        setBoardResetNonce((n) => n + 1);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong bg-transparent px-3 text-xs font-semibold text-ink-2 hover:bg-sunken"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </>
                )}

              {isStepSolved && !isLastStep && (
                <button
                  type="button"
                  data-testid="lesson-next-step"
                  disabled={saving}
                  onClick={handleContinue}
                  className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md bg-accent px-4 text-sm font-semibold text-on-accent transition hover:bg-accent-strong active:scale-[0.98]"
                >
                  <span>Next step</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {isStepSolved && isLastStep && !lessonCompleted && (
                <button
                  type="button"
                  data-testid="lesson-complete-button"
                  disabled={saving}
                  onClick={handleContinue}
                  className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md bg-accent px-4 text-sm font-semibold text-on-accent transition hover:bg-accent-strong"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>Complete lesson</span>
                </button>
              )}
            </div>

            <p className="prose-serif text-ink-2">{step.instruction}</p>

            {/* Quiz Options */}
            {step.type === "quiz" && step.quizOptions && (
              <div className="flex flex-col gap-2 pt-1">
                {step.quizOptions.map((opt, idx) => {
                  const isSelected = selectedQuizIndex === idx;
                  const isCorrect = idx === step.correctOptionIndex;
                  const solvedQuiz = completedSteps.has(stepIndex);

                  let style =
                    "border-line-strong bg-transparent text-ink-2 hover:border-accent/60";
                  if (solvedQuiz && isCorrect) {
                    style = "border-accent bg-accent/15 text-accent";
                  } else if (isSelected && !isCorrect) {
                    style = "border-danger/70 bg-danger/15 text-danger";
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      data-testid={`quiz-option-${idx}`}
                      onClick={() => handleQuizSelect(idx)}
                      className={`min-h-12 w-full rounded-md border px-3.5 py-2.5 text-left text-sm font-medium transition ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Feedback Banner */}
            {feedback && (
              <div
                role="status"
                data-testid="lesson-feedback"
                className={`rounded-lg border p-3 text-sm ${
                  feedback.kind === "success"
                    ? "border-accent/40 bg-accent/10 text-accent"
                    : feedback.kind === "error"
                      ? "border-danger/40 bg-danger/10 text-danger"
                      : "border-warn/40 bg-warn/10 text-warn"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Key Takeaway (shown for explain steps or after solving) */}
            {(step.type === "explain" || completedSteps.has(stepIndex)) && (
              <div className="border-l-2 border-accent bg-accent/[0.06] py-3 pr-3 pl-4 text-sm leading-relaxed text-ink-2">
                <p className="eyebrow mb-1 !text-accent">Takeaway</p>
                {step.explanation}
              </div>
            )}

            {/* Lesson Complete Card */}
            {lessonCompleted && isLastStep && (
              <div
                data-testid="lesson-completed-banner"
                className="mt-1 flex flex-col gap-3 rounded-lg border border-accent/40 bg-accent/10 p-4"
              >
                <div className="flex items-center gap-2 text-accent">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                  <span className="font-serif text-lg font-semibold">
                    Lesson complete
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {nextLessonSlug ? (
                    <Link
                      href={`/levels/${level.slug}/lessons/${nextLessonSlug}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-on-accent hover:bg-accent-strong"
                    >
                      <span>Next lesson</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link
                      href={`/levels/${level.slug}/puzzles`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-on-accent hover:bg-accent-strong"
                    >
                      <span>Practice level puzzles</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}

                  <Link
                    href={`/levels/${level.slug}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink-2 hover:bg-sunken"
                  >
                    <span>Back to level</span>
                  </Link>

                  {prevLessonSlug && (
                    <Link
                      href={`/levels/${level.slug}/lessons/${prevLessonSlug}`}
                      className="hidden"
                    >
                      Previous
                    </Link>
                  )}
                </div>
              </div>
            )}

            {!isStepSolved && (
              <p className="flex items-center gap-1.5 text-xs text-ink-3">
                <HelpCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {step.type === "quiz"
                    ? "Select the correct answer above to advance."
                    : "Tap or drag the piece on the board to complete this step."}
                </span>
              </p>
            )}
          </section>

          <CoachPanel
            key={`${lesson.id}-${step.id}`}
            fen={boardFen}
            levelId={level.id}
            contextType="lesson"
            contextId={`${lesson.id}-${step.id}`}
            bestMoveUci={step.expectedMoves?.[0] ?? null}
            compact={true}
          />
        </div>
      </div>
    </div>
  );
}

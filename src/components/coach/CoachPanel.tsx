"use client";

import { Lightbulb, MessageSquare, RotateCcw, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

export interface CoachMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ReviewMoveContext {
  fenBefore: string;
  playedSan: string;
  bestMoveUci: string | null;
  pvUci: string[];
  evalAfterCp: number | null;
  mateAfter: number | null;
}

export interface CoachPanelProps {
  fen: string;
  levelId: number;
  contextType: "lesson" | "puzzle" | "sparring" | "game_review";
  contextId: string;
  bestMoveUci?: string | null;
  pvUci?: string[];
  candidateMoveSan?: string | null;
  candidateEvalCp?: number | null;
  candidateMate?: number | null;
  reviewMoveContext?: ReviewMoveContext | null;
  headlineNote?: {
    kind: "info" | "success" | "warning" | "error";
    title: string;
    body: string;
    showTakeBack?: boolean;
    showBestArrow?: boolean;
  } | null;
  onTakeBack?: () => void;
  onShowBestArrow?: () => void;
  onAnswerReceived?: () => void;
  compact?: boolean;
}

const DEFAULT_QUICK_QUESTIONS = [
  "What's the threat?",
  "What's my best plan?",
  "Why is that best?",
];

const RETROSPECTIVE_QUESTION_RE =
  /(mistake|blunder|inaccuracy|wrong|bad|why did|why was|instead|better move|that move|was the best)/i;

export function CoachPanel({
  fen,
  levelId,
  contextType,
  contextId,
  bestMoveUci = null,
  pvUci = [],
  candidateMoveSan = null,
  candidateEvalCp = null,
  candidateMate = null,
  reviewMoveContext = null,
  headlineNote = null,
  onTakeBack,
  onShowBestArrow,
  onAnswerReceived,
  compact = false,
}: CoachPanelProps) {
  const [messages, setMessages] = useState<CoachMessageItem[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const onAnswerReceivedRef = useRef(onAnswerReceived);

  useEffect(() => {
    onAnswerReceivedRef.current = onAnswerReceived;
  }, [onAnswerReceived]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const quickQuestions =
    contextType === "game_review"
      ? [
          candidateMoveSan
            ? `Why not ${candidateMoveSan}?`
            : reviewMoveContext
              ? `Why was ${reviewMoveContext.playedSan} a mistake?`
              : "Why is that best?",
          "What's my best plan?",
          "What's the threat?",
        ]
      : DEFAULT_QUICK_QUESTIONS;

  const submitQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || asking) return;
    setAsking(true);
    setQuestion("");

    const userMsg: CoachMessageItem = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const useRetrospectiveReviewContext = Boolean(
        contextType === "game_review" &&
        !candidateMoveSan &&
        reviewMoveContext &&
        RETROSPECTIVE_QUESTION_RE.test(trimmed),
      );

      const effectiveFen =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.fenBefore
          : fen;
      const effectiveBestMoveUci =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.bestMoveUci
          : bestMoveUci;
      const effectivePvUci =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.pvUci
          : pvUci;
      const effectiveCandidateSan =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.playedSan
          : candidateMoveSan;
      const effectiveCandidateCp =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.evalAfterCp
          : candidateEvalCp;
      const effectiveCandidateMate =
        useRetrospectiveReviewContext && reviewMoveContext
          ? reviewMoveContext.mateAfter
          : candidateMate;

      const payload: Record<string, unknown> = {
        fen: effectiveFen,
        question: trimmed,
        levelId,
        contextType,
        contextId,
        bestMoveUci: effectiveBestMoveUci,
        pvUci: effectivePvUci,
      };
      if (effectiveCandidateSan) {
        payload.candidateMoveSan = effectiveCandidateSan;
        if (
          effectiveCandidateCp !== null &&
          effectiveCandidateCp !== undefined
        ) {
          payload.candidateEvalCp = effectiveCandidateCp;
        }
        if (
          effectiveCandidateMate !== null &&
          effectiveCandidateMate !== undefined
        ) {
          payload.candidateMate = effectiveCandidateMate;
        }
      }

      const res = await fetch("/api/coach/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
      if (!mountedRef.current || controller.signal.aborted) return;
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            content:
              "I couldn't reach the coach right now — try again in a moment.",
          },
        ]);
        return;
      }
      const data = (await res.json()) as { answer: string };
      if (!mountedRef.current || controller.signal.aborted) return;
      onAnswerReceivedRef.current?.();
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: data.answer,
        },
      ]);
    } catch {
      if (!mountedRef.current || controller.signal.aborted) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: "Network hiccup — please try asking again.",
        },
      ]);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (mountedRef.current) {
        setAsking(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <div
      data-testid="coach-panel"
      className={`flex flex-col gap-3 rounded-lg border border-line bg-surface shadow-card ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="text-lg leading-none text-ink">Coach</h2>
          <span className="text-xs text-ink-3">checked by Stockfish</span>
        </div>
        <span className="tabular text-xs text-ink-3">Level {levelId}</span>
      </div>

      {/* Live Move Nudge / Explanation Card */}
      {headlineNote && (
        <div
          role="status"
          data-testid="coach-headline-note"
          className={`flex flex-col gap-1.5 border-l-2 py-1 pl-3.5 text-sm leading-relaxed ${
            headlineNote.kind === "error"
              ? "border-danger"
              : headlineNote.kind === "warning"
                ? "border-warn"
                : headlineNote.kind === "success"
                  ? "border-accent"
                  : "border-line-strong"
          }`}
        >
          <p
            className={`font-semibold ${
              headlineNote.kind === "error"
                ? "text-danger"
                : headlineNote.kind === "warning"
                  ? "text-warn"
                  : headlineNote.kind === "success"
                    ? "text-accent"
                    : "text-ink"
            }`}
          >
            {headlineNote.title}
          </p>
          <p className="prose-serif !text-[0.95rem] text-ink-2">
            {headlineNote.body}
          </p>

          {(headlineNote.showTakeBack || headlineNote.showBestArrow) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {headlineNote.showTakeBack && onTakeBack && (
                <button
                  type="button"
                  data-testid="coach-take-back-button"
                  onClick={onTakeBack}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-warn px-3 text-xs font-semibold text-on-accent hover:opacity-90"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Take back &amp; retry</span>
                </button>
              )}
              {headlineNote.showBestArrow && onShowBestArrow && (
                <button
                  type="button"
                  onClick={onShowBestArrow}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-sunken"
                >
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show best move</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Quick-Ask Chips */}
      <div className="flex flex-wrap gap-1.5">
        {quickQuestions.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={asking}
            onClick={() => void submitQuestion(chip)}
            className="min-h-11 rounded-full border border-line-strong bg-transparent px-3.5 text-xs font-medium text-ink-2 transition hover:border-accent hover:text-accent disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      {messages.length > 0 && (
        <div
          data-testid="coach-messages"
          className="flex max-h-56 flex-col gap-3 overflow-y-auto border-y border-line py-3 text-sm"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`leading-relaxed ${
                m.role === "user"
                  ? "ml-8 self-end rounded-lg bg-sunken px-3 py-2 text-ink"
                  : "prose-serif mr-2 border-l-2 border-accent pl-3 !text-[0.95rem] text-ink"
              }`}
            >
              {m.content}
            </div>
          ))}
        </div>
      )}

      {/* Ask Coach Form */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <label htmlFor={`coach-ask-${contextId}`} className="sr-only">
          Ask your chess coach a question
        </label>
        <div className="relative flex-1">
          <MessageSquare
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <input
            id={`coach-ask-${contextId}`}
            data-testid="coach-ask-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask why a move works or fails…"
            className="min-h-11 w-full rounded-md border border-line-strong bg-paper pr-3 pl-9 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          data-testid="coach-ask-submit"
          disabled={asking || question.trim().length < 2}
          aria-label="Send question to coach"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md bg-accent px-3 text-on-accent transition hover:bg-accent-strong disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

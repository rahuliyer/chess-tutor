"use client";

import {
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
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
          RETROSPECTIVE_QUESTION_RE.test(trimmed)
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
        if (effectiveCandidateCp !== null && effectiveCandidateCp !== undefined) {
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
      className={`flex flex-col gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/90 ${
        compact ? "p-3" : "p-3.5 sm:p-4"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>AI Chess Coach</span>
        </div>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
          Level {levelId}
        </span>
      </div>

      {/* Live Move Nudge / Explanation Card */}
      {headlineNote && (
        <div
          role="status"
          data-testid="coach-headline-note"
          className={`flex flex-col gap-2 rounded-xl border p-3 text-xs leading-relaxed ${
            headlineNote.kind === "error"
              ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
              : headlineNote.kind === "warning"
                ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                : headlineNote.kind === "success"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"
                  : "border-slate-700 bg-slate-950/70 text-slate-200"
          }`}
        >
          <p className="font-bold">{headlineNote.title}</p>
          <p>{headlineNote.body}</p>

          {(headlineNote.showTakeBack || headlineNote.showBestArrow) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {headlineNote.showTakeBack && onTakeBack && (
                <button
                  type="button"
                  data-testid="coach-take-back-button"
                  onClick={onTakeBack}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Take Back &amp; Retry</span>
                </button>
              )}
              {headlineNote.showBestArrow && onShowBestArrow && (
                <button
                  type="button"
                  onClick={onShowBestArrow}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                >
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show Best Arrow</span>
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
            className="min-h-11 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-200 disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      {messages.length > 0 && (
        <div
          data-testid="coach-messages"
          className="flex max-h-44 flex-col gap-2 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-2.5 py-2 leading-relaxed ${
                m.role === "user"
                  ? "ml-6 bg-slate-800 text-slate-100"
                  : "mr-4 border border-emerald-500/20 bg-emerald-500/10 text-emerald-100"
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
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id={`coach-ask-${contextId}`}
            data-testid="coach-ask-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask why a move works or fails..."
            className="min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          data-testid="coach-ask-submit"
          disabled={asking || question.trim().length < 2}
          aria-label="Send question to coach"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-500 px-3 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

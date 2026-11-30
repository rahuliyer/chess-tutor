import { CheckCircle2, Lock, Sparkles, Swords } from "lucide-react";

const ROADMAP_PREVIEW = [
  {
    level: 1,
    title: "Special Moves, Board Vision & Blunder Prevention",
    elo: "600–750",
    highlights: "Lesson 1: Castling · Lesson 2: En Passant · Hanging Pieces · 1-Move Mates",
    unlocked: true,
  },
  {
    level: 2,
    title: "Opening Principles & King Safety",
    elo: "750–900",
    highlights: "Center control · Rapid development · Connecting rooks · Refuting queen traps",
    unlocked: false,
  },
  {
    level: 3,
    title: "Foundational Tactics I: Double Attacks",
    elo: "900–1050",
    highlights: "Forks · Absolute & relative pins · Skewers · Discovered attacks",
    unlocked: false,
  },
  {
    level: 4,
    title: "Foundational Tactics II: Combinations & Mating Nets",
    elo: "1050–1200",
    highlights: "Removing the defender · Deflection · Overloading · Classic mating patterns",
    unlocked: false,
  },
  {
    level: 5,
    title: "Essential Endgames",
    elo: "1200–1300",
    highlights: "Opposition & key squares · Rule of the Square · Lucena & Philidor rook endgames",
    unlocked: false,
  },
  {
    level: 6,
    title: "Positional Foundations & Pawn Structure",
    elo: "1300–1425",
    highlights: "Outposts · Good vs. bad bishops · Open files · Isolated & passed pawns",
    unlocked: false,
  },
  {
    level: 7,
    title: "Opening Repertoire & Middlegame Plans",
    elo: "1425–1525",
    highlights: "Italian/Ruy Lopez · Queen's Gambit · Sicilian & French structures · Prophylaxis",
    unlocked: false,
  },
  {
    level: 8,
    title: "Calculation, Candidate Moves & Mastery",
    elo: "1525–1650+",
    highlights: "Candidate moves · 3–4 ply forcing visualization · Converting & defending endgames",
    unlocked: false,
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-[#111923] to-emerald-950/30 p-4 sm:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>8-Level Guided Progression</span>
            </div>
            <h1 className="heading-fluid font-bold tracking-tight text-slate-50">
              Master Chess, One Level at a Time
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Start immediately with Castling and En Passant, sharpen your
              tactics with spaced-repetition puzzles, beat each level&apos;s
              sparring bot, and review every game with Stockfish + AI coaching.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-4 py-2 text-xs font-medium text-slate-200">
              <Swords className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Win 1 Sparring Game to Clear Each Level</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Curriculum Roadmap" className="grid gap-3 md:grid-cols-2">
        {ROADMAP_PREVIEW.map((item) => (
          <article
            key={item.level}
            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
              item.unlocked
                ? "border-emerald-500/40 bg-[#111923]"
                : "border-slate-800/80 bg-[#111923]/60"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-200">
                    Level {item.level}
                  </span>
                  <span className="text-emerald-400">{item.elo} Elo</span>
                </div>
                <h2 className="text-base font-semibold text-slate-100">
                  {item.title}
                </h2>
              </div>
              {item.unlocked ? (
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-emerald-400"
                  aria-label="Unlocked"
                />
              ) : (
                <Lock
                  className="h-5 w-5 shrink-0 text-slate-500"
                  aria-label="Locked"
                />
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              {item.highlights}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}

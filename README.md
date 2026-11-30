# Chess Tutor

An open-source (**GPL-3.0**) full-stack, **mobile & iPad-first** chess learning platform for players who know how the pieces move, capture, check, and checkmate — starting immediately with **Castling** and **En Passant** and progressing level-by-level from **Post-Beginner (~600 Elo)** to **Club / Intermediate (~1650+ Elo)**.

Engineered as a self-verifying **Cloud Software Factory** so developers and autonomous coding agents can make changes and verify correctness end-to-end with a single `pnpm verify` command.

## Curriculum Overview (8 Levels, 25 Lessons, 80+ Puzzles)

1. **Level 1 — Special Moves, Board Vision & Blunder Prevention (600–750 Elo):** Castling (Lesson 1), En Passant (Lesson 2), Hanging Pieces & Fair Trades (Lesson 3), CCT Checklist & 1-Move Checkmates (Lesson 4)
2. **Level 2 — Opening Principles & King Safety (750–900 Elo)**
3. **Level 3 — Foundational Tactics I: Double Attacks (900–1050 Elo)**
4. **Level 4 — Foundational Tactics II: Combinations & Mating Nets (1050–1200 Elo)**
5. **Level 5 — Essential Endgames (1200–1300 Elo)**
6. **Level 6 — Positional Foundations & Pawn Structure (1300–1425 Elo)**
7. **Level 7 — Opening Repertoire & Middlegame Plans (1425–1525 Elo)**
8. **Level 8 — Calculation, Candidate Moves & Mastery (1525–1650+ Elo)**

## Core Features

- **Mobile & iPad-First Touch UX:** Responsive Phone Portrait, iPad Portrait, iPad Landscape, and Desktop layouts with Lichess `chessground`, tap-to-move + drag-and-drop, touch arrow-drawing toggle, and PWA Add-to-Home-Screen support.
- **Interactive Guided Lessons:** 25 multi-step lessons with guided arrows, square highlights, and legal-move feedback.
- **SM-2 Spaced-Repetition Puzzles:** 80+ Stockfish-audited tactical & endgame puzzles with progressive 3-tier Socratic hints.
- **Guided Sparring:** Level-calibrated Stockfish WASM bot with real-time coach nudges, takebacks, and a win-to-clear mastery gate.
- **Post-Game Gameplay Review:** Every completed game (sparring, free play, or imported PGN) produces a move-by-move accuracy review, interactive evaluation graph, top turning points, concrete improvement suggestions, interactive "Ask Why?" Q&A, and 1-click links to matching curriculum lessons/puzzles.
- **Grounded Swappable AI Coach:** Stockfish WASM + deterministic `chess.js` Position Fact Extraction power a Vercel AI SDK coach (`google`, `openai`, `anthropic`, `openrouter`, and deterministic `mock` for hermetic CI).

## Quick Start

```bash
pnpm install
cp .env.example .env.local
pnpm db:push
pnpm db:seed
pnpm dev
```

## Software Factory Verification

Run the full autonomous verification gate (requires zero external secrets):

```bash
pnpm verify
```

See [AGENTS.md](./AGENTS.md) and [ARCHITECTURE.md](./ARCHITECTURE.md) for engineering invariants, system diagrams, and contributor workflows.

## License

GNU General Public License v3.0 (GPL-3.0). See [LICENSE](./LICENSE).

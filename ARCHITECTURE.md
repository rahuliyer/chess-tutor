# ARCHITECTURE.md — Chess Tutor System Architecture

This document is the living technical blueprint for **Chess Tutor** (GPL-3.0). Keep it updated whenever system boundaries, routes, database tables, or engine/coaching contracts evolve.

## 1. High-Level System Topology

```mermaid
flowchart LR
    subgraph Browser["Phone, iPad & Desktop Client (Next.js App Router + React)"]
        UI["Touch-First Chessground Board & Study Studio"]
        ChessJS["chess.js (Rules & SAN/FEN)"]
        Facts["Position Fact Extractor"]
        SF["Stockfish WASM (Web Worker)"]
        UI --> ChessJS
        UI --> SF
        ChessJS --> Facts
    end

    subgraph Server["Next.js Route Handlers & Middleware"]
        Auth["Clerk Auth / Test-Bypass Adapter"]
        CoachAPI["/api/coach/* (Explain, Hint, Ask, Report)"]
        Validator["Deterministic Legal-Move Post-Check"]
        ProgressAPI["/api/levels, /api/puzzles, /api/games"]
        Adapter["Vercel AI SDK Factory (Google / OpenAI / Anthropic / OpenRouter / Mock)"]
        Auth --> CoachAPI
        Auth --> ProgressAPI
        CoachAPI --> Adapter
        Adapter --> Validator
    end

    subgraph Storage["Turso (libSQL + Drizzle ORM)"]
        DB[("Cloud Turso (Prod) / Ephemeral libSQL File (CI)")]
    end

    UI -->|"FEN + Stockfish PV + Verified Facts"| CoachAPI
    UI --> ProgressAPI
    CoachAPI <--> DB
    ProgressAPI <--> DB
```

## 2. Mobile & iPad-First Responsive Architecture

Phones and iPads are the primary target form factors (desktop is supported cleanly as a secondary modality):

- **Phone Portrait (`< 768px`, e.g., `390x844`):** Compact sticky header + fixed bottom tab bar (`Roadmap`, `Puzzles`, `Sparring`, `Play`). The board sizes to `min(100vw - 16px, 50dvh)` with a horizontal `EvalBar` and a compact Coach/CTA panel directly below so board and primary coaching controls fit above the fold.
- **iPad Portrait (`768px-1023px`, e.g., `820x1180`):** Large centered board (`min(82vw, 56dvh)`), horizontal `EvalBar`, bottom navigation bar, and a two-column Coach + Moves tray below.
- **iPad Landscape & Desktop (`>= 1024px`, e.g., `1180x820`, `1280x800`):** Split study studio with large square board + vertical `EvalBar` on the left and scrollable Coach / Moves / Ask panel on the right.
- **Touch Ergonomics:** `touch-action: none` on the board prevents scroll interference during piece dragging; both tap-to-move and drag-and-drop are first-class; an explicit **Draw Arrows** toggle enables touch/Apple Pencil calculation arrows without right-click; all controls maintain >= 44×44px touch targets and `100dvh` + `env(safe-area-inset-bottom)`.

## 3. Core Subsystems

### 3.1 Board UI & Chess Rules (`src/components/board/`, `src/lib/chess/`)
- **Board Engine:** Lichess `@lichess-org/chessground` wrapped in `ChessBoard.tsx` using the package's bundled `cburnett` SVG CSS (`chessground.cburnett.css`) plus custom Slate, Tournament Green, and Warm Walnut palettes (`board-themes.css`).
- **Tutoring Overlays:** Coach hints/threats render via `drawable.autoShapes`; a touch-friendly **Draw Arrows** overlay mode lets Phone/iPad users draw calculation arrows without right-click; a touch-friendly `Promote Pawn` dialog handles promotions; move-quality badges (`★`, `!`, `?!`, `?`, `??`) render via a synchronized React overlay layer; adaptive `EvalBar.tsx` switches between horizontal (Phone/iPad Portrait) and vertical (iPad Landscape/Desktop).
- **Rules & Deterministic Chess Logic (`src/lib/chess/`):**
  - `position-facts.ts`: Extracts material balance, hanging/outnumbered pieces, castling rights, en passant moves, legal checks/captures, king safety, opening-principles checklist, UCI-to-SAN PV formatting, and tactical motif tags using `chess.js`.
  - `eval-utils.ts`: Lichess win-probability scaling, move classification (`best`/`excellent`/`good`/`inaccuracy`/`mistake`/`blunder`), accuracy %, and ACPL.
  - `srs.ts`: Pure SM-2 spaced repetition scheduler (`calculateNextReview`, `puzzleOutcomeToSrsQuality`).
  - `coach-validator.ts`: Deterministic SAN move and numbered variation post-checker verifying LLM move citations against `chess.js`.

### 3.2 Stockfish WASM Engine (`src/lib/engine/`, `scripts/copy-assets.ts`)
- **Asset Copy Pipeline (`scripts/copy-assets.ts`):** Copies `stockfish-19-lite-single.js` and `stockfish-19-lite-single.wasm` (~1.8 MB total, zero `SharedArrayBuffer` / COOP-COEP requirements) from `node_modules/stockfish/bin/` to `public/stockfish/` automatically on `predev` and `prebuild`.
- **UCI Parser (`uci-parser.ts`):** Pure parser for `info depth ... multipv ... score cp/mate ... pv ...` and `bestmove ...`, normalizing scores to White's perspective.
- **Browser Worker (`stockfish-client.ts`):** Runs `stockfish-19-lite-single.js` in a dedicated Web Worker with incrementing request-ID cancellation, `evaluatePosition`, `analyzeFullGame`, and `getCalibratedBotMove` (using UCI `UCI_LimitStrength` + `UCI_Elo` for `>= 1320` Elo and calibrated MultiPV candidate sampling for `600–1319` Elo below Stockfish's native `UCI_Elo` floor).
- **Node Engine Runner (`stockfish-node.ts`):** Spawns Stockfish 19 lite-single via `child_process.spawn` for deterministic CI unit tests and the puzzle optimality auditor.

### 3.3 Grounded Hybrid LLM Coaching Pipeline (`src/lib/coach/`, `src/app/api/coach/`)

```mermaid
sequenceDiagram
    participant User
    participant Client as Board + chess.js + Stockfish
    participant API as /api/coach/*
    participant Cache as Turso coach_cache
    participant LLM as Vercel AI SDK Provider
    participant Validator as coach-validator.ts

    User->>Client: Plays move / requests hint / asks "Why didn't Bxd5 work?"
    Client->>Client: Run Stockfish MultiPV + extract PositionFacts (hanging pieces, king safety, SAN PVs)
    Client->>API: POST verified packet (FEN, facts, PVs, levelId, question)
    API->>Cache: Lookup deterministic cache key
    alt Cache Hit
        Cache-->>API: Cached verified response
    else Cache Miss
        API->>LLM: Level-calibrated prompt grounded strictly in packet
        LLM-->>API: Generated coaching text / structured JSON
        API->>Validator: Verify all cited SAN moves are legal in chess.js
        API->>Cache: Persist verified response
    end
    API-->>User: Stream coaching explanation + clickable variation arrows
```

- **Swappable Provider Factory (`src/lib/coach/provider.ts`):** Uses the Vercel AI SDK (`ai`) so changing `LLM_PROVIDER` and `LLM_MODEL` switches between `google`, `openai`, `anthropic`, `openrouter`, and deterministic `mock`.
- **Deterministic `mock` Provider:** Synthesizes realistic, grounded coaching responses directly from verified `PositionFacts` and Stockfish PVs for 100% hermetic CI/E2E verification.
- **Deterministic Post-Check (`src/lib/chess/coach-validator.ts`):** Validates SAN move tokens referenced in coach responses against legal moves in `chess.js`.

### 3.4 Database Schema & Persistence (`src/db/`)
Powered by **Turso (libSQL)** + **Drizzle ORM** (`@libsql/client`):

```mermaid
erDiagram
    users ||--o{ user_lesson_progress : tracks
    users ||--o{ user_puzzle_srs : schedules
    users ||--o{ games : plays
    users ||--o{ coach_messages : asks
    levels ||--o{ lessons : contains
    levels ||--o{ puzzles : contains
    levels ||--o{ games : calibrates
    lessons ||--o{ user_lesson_progress : records
    puzzles ||--o{ user_puzzle_srs : records

    users {
        text id PK
        text clerk_id UK
        text name
        text email
        integer estimated_elo
        integer current_level_id
        boolean unlock_all_levels
        integer created_at
    }
    levels {
        integer id PK
        text slug UK
        integer order_index
        text title
        integer elo_min
        integer elo_max
        text description
        text objectives_json
        text mastery_criteria_json
        text sparring_config_json
    }
    lessons {
        text id PK
        integer level_id FK
        integer order_index
        text slug UK
        text title
        text summary
        integer estimated_minutes
        text steps_json
    }
    puzzles {
        text id PK
        integer level_id FK
        text title
        text fen
        text solution_moves_json
        integer rating
        text motifs_json
        text explanation
    }
    user_puzzle_srs {
        text user_id FK
        text puzzle_id FK
        real ease_factor
        integer interval_days
        integer repetitions
        integer next_review_at
        integer attempts
        integer solved_count
        text last_result
    }
    games {
        text id PK
        text user_id FK
        text mode
        integer level_id FK
        text player_color
        integer bot_elo
        text pgn
        text result
        real accuracy_white
        real accuracy_black
        real acpl
        text analysis_json
        text coach_report_json
        integer created_at
    }
```

Additional utility tables & bootstrapping:
- `coach_cache(cache_key PK, response_json, created_at)`
- `coach_messages(id PK, user_id FK, context_type, context_id, fen, role, content, created_at)`
- **Automatic Cold-Start Bootstrapping (`src/db/index.ts`, `src/db/ensure-schema.ts`, `src/db/load-env.ts`):** `ensureDbSchemaReady()` idempotently creates all tables once per process/connection on first authenticated request or curriculum seed check so brand-new Turso or local SQLite databases never fail with missing-table errors. Standalone CLI commands (`pnpm db:push`, `pnpm db:seed`) also load `.env.local` and `.env` without overriding explicit shell variables.

### 3.5 Authentication Boundary & Health Check (`src/lib/auth-config.ts`, `src/lib/auth.ts`, `src/middleware.ts`, `src/app/api/health/route.ts`)
- **Edge-Safe Config Split (`src/lib/auth-config.ts`):** Pure environment checks (`isClerkConfigured()`, `isTestAuthBypassEnabled()`) live in `auth-config.ts` with zero Node/DB imports so Next.js Edge middleware never bundles `@libsql/client` or `node:fs`.
- **Three Middleware & Auth States:**
  1. **`clerk` (Production — Clerk Core 3 / `@clerk/nextjs` v7):** When both `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are configured, `src/middleware.ts` runs `clerkMiddleware()` so request auth context is available everywhere, `<AppShell>` renders `<Show when="signed-in">` / `<Show when="signed-out">` controls inside `<ClerkProvider>`, and every protected page and API route enforces resource-level auth via `getCurrentUser()` (`401 Unauthorized` on APIs, Sign-In prompt on pages). `isTestAuthBypassEnabled()` always returns `false`. `getCurrentUser()` resolves Clerk's `userId` to a Turso `users` row, auto-provisioning on first visit.
  2. **`bypass` (Hermetic CI & Local Dev):** When Clerk keys are absent and `ALLOW_TEST_AUTH_BYPASS=true`, middleware passes through via `NextResponse.next()`, `<ClerkProvider>` is omitted from `RootLayout`, and `getCurrentUser()` provisions/returns the deterministic `test-learner` user in Turso.
  3. **`unconfigured` (Missing Keys, Bypass Disabled):** When Clerk keys are absent and `ALLOW_TEST_AUTH_BYPASS` is not `"true"`, middleware passes through without crashing while `getCurrentUser()` returns `null` so protected API handlers fail closed (`401 Unauthorized`).
- **Health & Readiness Endpoint (`GET /api/health`):** Forces dynamic execution, runs `SELECT 1` against the active libSQL/Turso client via `checkDbHealth()`, and returns HTTP `200` with `{ status: "ok", db: "turso" | "sqlite", authMode, llmProvider, timestamp }` (or HTTP `500` on database connectivity failure).

### 3.6 Curriculum, Mastery Gate & Learning APIs (`src/content/`, `src/db/seed.ts`, `src/lib/curriculum-progress.ts`)
- **Pure Content Definitions (`src/content/`):** Zod-validated schemas (`types.ts`) and 8 progressive levels (`level-1.ts` .. `level-8.ts`) containing **25 interactive multi-step lessons** (starting with **Lesson 1: Mastering Castling** and **Lesson 2: En Passant & Special Pawn Tactics**) and **80 curated tactical & endgame puzzles**.
- **Stockfish 19 Curriculum Auditor (`scripts/verify-puzzles.ts`, `pnpm verify:puzzles`):** Runs Stockfish 19 lite-single (`MultiPV=2`, depth 12) in Node over every puzzle and `find_best` lesson step, failing CI if any position is illegal, suboptimal, or cooked (ambiguous top-2 gap).
- **Idempotent Database Seed (`src/db/seed.ts`, `pnpm db:seed`):** Upserts all 8 levels, 25 lessons, and 80 puzzles into Turso/libSQL via `onConflictDoUpdate` without disturbing learner progress or games. `ensureCurriculumSeeded()` also guarantees automatic bootstrapping on empty databases.
- **Mastery Gate Service (`src/lib/curriculum-progress.ts`):**
  - Level 1 is unlocked by default; Level `N` unlocks when `user.unlockAllLevels === true` or Level `N - 1` satisfies all 3 Mastery Gate criteria:
    1. All interactive lessons in the level completed
    2. >= 75% mastery across >= 8 attempted level puzzles
    3. **Win** at least 1 sparring game (`mode = "sparring"`, `result = "win"`) against that level's bot (losses and draws do not satisfy the gate)
- **Shipped Curriculum, Coaching & Game API Routes:**
  - `GET /api/levels`, `GET /api/levels/[slug]` — 8-level overview and unlocked level details with Mastery Gate checklists (`403` when locked)
  - `POST /api/lessons/[lessonId]/progress` — Persists step index, completion state, and Elo progression (`403` when locked)
  - `GET /api/puzzles?levelId=&mode=`, `POST /api/puzzles/[puzzleId]/attempt` — SM-2 prioritized puzzle queue and review updates (`403` when locked)
  - `GET /api/profile` & `PATCH /api/profile` — Live learner Elo/due counts and `unlockAllLevels` toggle
  - `POST /api/coach/explain-move` — Grounded move quality explanation with server-side `PositionFacts`, SAN post-check, and Turso `coach_cache`
  - `POST /api/coach/hint` — 3-tier Socratic hints (Tier 1 motif nudge, Tier 2 piece/square, Tier 3 move + rationale)
  - `POST /api/coach/ask` — Grounded interactive Q&A logged to `coach_messages`
  - `POST /api/coach/game-report` — Structured post-game report card with 1-click curriculum recommendations
  - `GET /api/games`, `POST /api/games`, `GET /api/games/[id]`, `PATCH /api/games/[id]` — Persists sparring, free-play, and imported games with PGN validation, ownership checks, immutable finished results, and Mastery Gate sparring-win updates
- **Interactive Study Pages:** `/` (Roadmap), `/levels/[slug]` (Level Hub), `/levels/[slug]/lessons/[lessonSlug]` (`LessonStudio`), `/puzzles` & `/levels/[slug]/puzzles` (`PuzzleTrainer`), `/sparring` & `/levels/[slug]/sparring` (`SparringArena` powered by browser Stockfish 19 WASM Web Worker with live blunder nudges, takebacks, hints, and game saving), `/play` (`FreePlayStudio` with custom 600–2000 Elo Stockfish bot, PGN Import with sample games, and Recent Games archive), and `/games/[id]` (`GameReviewStudio` + `EvalGraph` running full move-by-move Stockfish 19 WASM blunder analysis, persisting `analysis_json` & `coach_report_json`, interactive Evaluation Graph, Best Move arrows, "What if?" candidate move exploration, Coach Report Card with 1-click curriculum recommendations, and grounded "Ask Why?" Q&A).

## 4. Cloud Software Factory & Verification Architecture

```mermaid
flowchart TD
    Edit["Code / Curriculum Change"] --> Fast["pnpm verify:fast"]
    Fast --> Lint["ESLint + tsc --noEmit"]
    Fast --> Unit["Vitest: Chess Logic, Coach Grounding, DB Integration, Curriculum Legality"]
    Fast --> Audit["Stockfish Node Auditor: Puzzle Optimality & Uniqueness"]
    Fast --> Build["pnpm build (Next.js Production Bundle)"]
    Build --> E2E["pnpm test:e2e (Playwright: Phone + iPad Portrait/Landscape + Desktop)"]
    E2E -->|"All Green"| Merge["PR Ready for Codex Review & Merge"]
```

- **`.github/workflows/ci.yml`:** Runs `verify-fast` (ESLint + `tsc --noEmit` + Vitest + `pnpm verify:puzzles`) and `build-and-e2e` on every push and PR, creating `.tmp/` before running `pnpm db:push && pnpm db:seed` against ephemeral libSQL and uploading Playwright traces and screenshots on failure.
- **`.devcontainer/devcontainer.json`:** Provides a reproducible cloud container with Node, pnpm, and Playwright Chromium dependencies pre-installed.
- **`.github/workflows/coach-eval.yml` (`pnpm verify:coach`):** Manual `workflow_dispatch` golden-set evaluation verifying zero SAN hallucinations across `google`, `openai`, `anthropic`, `openrouter`, or `mock` providers.

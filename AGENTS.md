# AGENTS.md — Autonomous Agent & Developer Handbook

This repository is engineered as a **self-verifying Cloud Software Factory** for **Chess Tutor** (GPL-3.0). Any developer or autonomous coding agent should be able to modify code, curriculum, database schemas, or coaching prompts and verify correctness end-to-end without manual intervention or external API secrets.

## 1. Repository Layout & Ownership Boundaries

| Path | Ownership & Responsibility |
| :--- | :--- |
| `src/content/` | Zod schemas (`types.ts`) and 8-level curriculum definitions (`levels/level-1.ts` .. `level-8.ts`, 25 lessons starting with Castling & En Passant, 80+ puzzles). Pure data — no React or DB imports. |
| `src/lib/chess/` | Deterministic chess logic backed by `chess.js`: `position-facts.ts`, `eval-utils.ts`, `srs.ts`, `coach-validator.ts`. Must remain pure and 100% unit-tested. |
| `src/lib/engine/` | Stockfish UCI parsing (`uci-parser.ts`), browser Web Worker manager (`stockfish-client.ts`), and Node Stockfish runner (`stockfish-node.ts`) for CI verification. |
| `src/lib/coach/` | Swappable Vercel AI SDK provider factory (`provider.ts` including deterministic `mock`), level-calibrated `prompts.ts`, and Turso `cache.ts`. |
| `src/db/` | Drizzle ORM schema (`schema.ts`), libSQL/Turso client (`index.ts`), and idempotent seed script (`seed.ts`). |
| `src/lib/auth.ts` | Auth boundary wrapping Clerk (`@clerk/nextjs`) and Turso user sync, with guarded `ALLOW_TEST_AUTH_BYPASS=true` for hermetic CI/E2E. |
| `src/components/` | Mobile & iPad-first UI components (`board/ChessBoard.tsx`, `board/EvalBar.tsx`, `layout/AppShell.tsx`, `coach/CoachPanel.tsx`). |
| `src/app/` | Next.js App Router pages and API route handlers (`api/levels`, `api/lessons`, `api/puzzles`, `api/games`, `api/coach`, `api/health`). |
| `scripts/` | Verification & automation scripts (`verify-puzzles.ts`, `verify-coach-eval.ts`, `copy-assets.ts`). |
| `e2e/` | Playwright multi-device E2E suites (Phone Portrait `390x844`, iPad Portrait `820x1180`, iPad Landscape `1180x820`, Desktop `1280x800`). |

## 2. Standard Commands (Software Factory Loop)

Run these commands from the repository root using `pnpm`:

```bash
# Fast inner verification loop
pnpm verify:fast      # lint + typecheck + vitest unit/DB tests + Stockfish puzzle auditor

# Full autonomous verification gate (run before opening or updating any PR)
pnpm verify           # verify:fast + production Next.js build + multi-device Playwright E2E

# Granular commands
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit
pnpm test             # Vitest unit, curriculum legality, coach grounding & DB integration tests
pnpm verify:puzzles   # Stockfish WASM Node auditor verifying puzzle optimality & uniqueness
pnpm verify:coach     # Optional live LLM golden-set eval (requires configured LLM API key)
pnpm build            # Next.js production build
pnpm test:e2e         # Playwright E2E against production build (hermetic: mock LLM + local libSQL)

# Database commands
pnpm db:push          # Push Drizzle schema to TURSO_DATABASE_URL (or local SQLite fallback)
pnpm db:seed          # Idempotently seed all 8 levels, 25 lessons, and 80+ puzzles
```

## 3. File-to-Test Mapping

Whenever you modify files in a given area, run the matching targeted check first, then run `pnpm verify` before pushing:

- **`src/content/**`**: `pnpm test src/content` AND `pnpm verify:puzzles`
- **`src/lib/chess/**`**: `pnpm test src/lib/chess`
- **`src/lib/engine/**`**: `pnpm test src/lib/engine` AND `pnpm test:e2e`
- **`src/lib/coach/**` or `src/app/api/coach/**`**: `pnpm test src/lib/coach` AND `pnpm test:e2e` (plus `pnpm verify:coach` when testing prompt changes against a live API key)
- **`src/db/**`**: `pnpm test src/db` AND `pnpm db:push && pnpm db:seed`
- **`src/components/**` or `src/app/**`**: `pnpm typecheck && pnpm build && pnpm test:e2e`

## 4. Non-Negotiable Engineering Invariants

1. **Deterministic Ground Truth for Chess:**
   - Never ask the LLM to determine move legality, evaluate a raw FEN without Stockfish, or invent tactical lines on its own.
   - All coaching routes must receive verified `PositionFacts` (computed by `chess.js`) + Stockfish MultiPV lines, and must validate LLM-cited SAN moves/variations via `src/lib/chess/coach-validator.ts`.
2. **Engine-Audited Curriculum Content:**
   - Every lesson FEN and expected move must execute legally in `chess.js`.
   - Every puzzle solution and `find_best` lesson step must pass `pnpm verify:puzzles` (Stockfish confirms the intended move is optimal and unambiguous).
3. **Mobile & iPad-First Touch Ergonomics:**
   - Phone Portrait (`390x844`) and iPad Portrait/Landscape (`820x1180`, `1180x820`) are primary targets.
   - Never introduce horizontal overflow (`scrollWidth > innerWidth`), keep `touch-action: none` on the board container, preserve >= 44x44px touch targets, and keep board + primary Coach controls visible above the fold.
4. **100% Hermetic Cloud Verification:**
   - `pnpm verify` MUST pass in a clean cloud runner with **zero external secrets** (no live Turso token, no Clerk keys, no paid LLM API keys).
   - Keep `LLM_PROVIDER=mock`, local `file:` libSQL fallback, and `ALLOW_TEST_AUTH_BYPASS=true` working at all times.
5. **Zero Runtime Noise in Browser E2E:**
   - Playwright E2E tests fail immediately on any uncaught `pageerror`, `console.error`, or HTTP 5xx response. Do not suppress or weaken these assertions.
6. **Living Architecture Documentation:**
   - Whenever you add/modify API routes, database tables, auth flows, or coaching/engine contracts, update `ARCHITECTURE.md` in the same PR.
7. **Git & PR Hygiene:**
   - Keep commits small, focused, and self-contained.
   - Open one PR per feature, wait for CI and Codex review comments, address valid feedback, and merge only when green.

## 5. Environment Variables

See `.env.example` for the full reference:
- **Database:** `TURSO_DATABASE_URL` (defaults to `file:./local.db`), `TURSO_AUTH_TOKEN`
- **Auth:** `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ALLOW_TEST_AUTH_BYPASS` (CI/local test only)
- **LLM Coach:** `LLM_PROVIDER` (`google` | `openai` | `anthropic` | `openrouter` | `mock`), `LLM_MODEL`, and provider API key (`GOOGLE_GENERATIVE_AI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENROUTER_API_KEY`)

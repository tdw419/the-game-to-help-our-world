# TICKET — rung003: v0.3.1 Adopt glyphbot (createBrowserHarness + index.routes) in site/chat.js & site/chat.html

## Section 0: Horizon Coherence (scheduled vs measured)
- **What was scheduled:** `glyphbot/HARNESS_FIRST.md` Roadmap v0.3 item 1 — eliminate the two-engine split between `glyphbot` and `the-game-to-help-our-world/site/chat.js`.
- **What the silicon measured:** Commit `c44a7cc` landed 20 deterministic intent routes inside `site/data/chat_index.json` (191,172 bytes, 44 constraints, 131 chunks, passes `glyphbot.guardIndex()`), while `site/chat.js` still carries its own duplicated BM25 retriever and hardcoded `INTENT_ROUTES` array and ignores `index.routes`.
- **Divergence check:**
  - [x] ALIGNED — removes engine duplication and makes `site/data/chat_index.json` the single source of truth for intent routes while keeping GitHub Pages static deployment zero-bundler and deterministic.

## Charter
`glyphbot/HARNESS_FIRST.md` Roadmap v0.3.1 + `game_help` lane rules in `.factory/queue_state.json`.

## Goal
Replace the duplicated BM25/routing implementation in `site/chat.js` with `glyphbot` v0.2.0 (`guardIndex`, `createRetriever`, `answerQuestion`, `detectWebGPU`, `createBrowserHarness`) reading `index.routes` from `site/data/chat_index.json`, ship the vendored browser-ready ESM modules through `scripts/cms.mjs` (`buildGhowSite`), and keep `npm test`, `npm run typecheck`, and deterministic `manifestSha256` green.

## Stages (probe → RED → GREEN → receipt)
- stage-0 (disruption 0): Run `npm test && npm run typecheck` to confirm green baseline. Verify `glyphbot` built ESM artifacts exist at `/home/jericho/projects/zion/projects/glyphbot/dist/` (`index.js`, `retriever.js`, `normalize.js`, `verifiers.js`, `harness.js`, `browser.js`, `types.js`, `executors/webllm.js`).
- stage-1 RED: Add tests in `src/chat.test.ts` asserting:
  1. `site/chat.js` does NOT hardcode `const INTENT_ROUTES` and instead honors custom `routes` supplied in `indexData` (proving `createRetriever` uses `index.routes`, not a hardcoded table).
  2. `createRetriever` / `guardIndex` rejects malformed index bundles (duplicate constraint ID or bad route target) fail-closed.
  3. `buildGhowSite` includes the vendored `glyphbot` ESM modules in `dist/` and `api/v1/manifest.json` with deterministic `manifestSha256`.
  Confirm the new tests FAIL on the current duplicated `site/chat.js`.
- stage-2 GREEN:
  - Vendor the built zero-dependency `glyphbot` v0.2.0 ESM runtime files into `site/vendor/glyphbot/` (keep zero npm runtime dependencies and zero bundler requirement for GitHub Pages).
  - Refactor `site/chat.js` into a thin facade over `./vendor/glyphbot/index.js` exporting `normalizeHebrew`, `tokenize`, `createRetriever`, `answerQuestion`, `formatCitation`, `detectWebGPU`, `guardIndex`, `createBrowserHarness`, and `RECOMMENDED_WEBLLM_MODELS` (preserving full backwards-compatibility with `site/chat.d.ts` and `src/chat.test.ts`).
  - Update `site/chat.html` to initialize through `createBrowserHarness({ indexUrl: './data/chat_index.json', ... })` so Tier-1 runs through `guardIndex()` on page load, with clean status pills and zero broken DOM flows.
  - Update `scripts/cms.mjs` (`buildGhowSite`) to bundle all `site/vendor/glyphbot/**/*.js` files into `dist/vendor/glyphbot/...` so static preview / GitHub Pages works out of the box and `manifestSha256` remains reproducible.
  - Update `site/chat.d.ts` if needed so `npm run typecheck` is clean.
  - Run `npm test && npm run typecheck && npm run cms:validate && npm run cms:build`.
- stage-3: Write receipt `.factory/receipts/rung3_adopt_glyphbot.md`, mark `rung003` `LANDED` in `.factory/queue_state.json`, commit exact staged files only (do NOT touch untracked pre-existing files).

## Constraints
- Lane rules apply (see `.factory/queue_state.json`).
- Zero bundler / zero CDN required for Tier-1 static GitHub Pages operation.
- Do NOT break any existing test in `src/chat.test.ts`, `src/cms.test.ts`, `src/server.test.ts`, or `src/core/points.test.ts`.
- Preserve `manifestSha256` reproducibility when `generatedAt` is pinned.
- Stage strictly by explicit filename (repo has pre-existing untracked files like `templates/` and `.code-workspace` — leave them untouched).

## Measured state (do not re-derive)
- `site/data/chat_index.json` carries `routes=20`, `constraints=44`, `chunks=131` (commit `c44a7cc`), verified passing `glyphbot.guardIndex()`.
- `glyphbot` v0.2.0 built ESM lives at `/home/jericho/projects/zion/projects/glyphbot/dist/` (zero runtime dependencies).

## Receipt skeleton (first-pass format — fill on landing)
Copy this skeleton to `.factory/receipts/rung3_adopt_glyphbot.md` at landing; replace every `<...>` and delete nothing.

# RECEIPT — rung003: v0.3.1 Adopt glyphbot in site/chat.js & site/chat.html

## What PASS proves
<one paragraph: affirmative invariants including index.routes consumption, guardIndex fail-closed, and deterministic dist/ manifest>

## Commands and outputs (paired in the same fence)
```bash
npm run typecheck
<actual output>
npm test
<actual output>
npm run cms:validate
<actual output>
npm run cms:build -- --generated-at 2026-12-26T00:00:00.000Z
<actual output>
```

## What this does NOT prove (proof-limiting section — required)
- Does not exercise live browser WebGPU download/inference of a real MLC checkpoint (Tier-2 WebLLM remains progressive opt-in; v0.3.3 covers the live browser GPU matrix).
- Vendored `site/vendor/glyphbot/` is a snapshot of `glyphbot` v0.2.0 and must be re-synced when `glyphbot` ships v0.4+.

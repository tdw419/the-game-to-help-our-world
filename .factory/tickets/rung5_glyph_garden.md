# TICKET — rung005: Glyph Garden — ledger-rendered tile garden (pure-core derivation + site renderer)

## Section 0: Horizon Coherence (scheduled vs measured)
- **What was scheduled:** `docs/Glyph Garden - Device-Native Delight Spec.md` — ledger-rendered tile garden with Dorfromantik-cozy placement, VISUAL-ONLY synergies, grown from the player's own ledger (G1), never affecting points (G2), local-only (G3). Binding Constraints §2.4 (self-vs-self, no leaderboards), §7 Monetization Firewall (game primary), BG1 (distance-covered framing), BG4 (points are scaffolds; garden visuals carry the delight).
- **What the silicon measured:** `site/index.html` and `site/chat.html` contain ZERO occurrences of "garden" or "mosaic" (grep, 2026-12-30); rung004 (commit `dd07b78`) shipped the binary opening FSM + "One thing from my phone right now" deterministic phone picker; the core (`src/core/points.ts`) exposes `LedgerEntry`/`LedgerState`/`addPoints`/`getTotal`/`getMissionPoints`/`getMissions` — everything the garden needs as input, nothing garden-specific yet.
- **Divergence check:**
  - [x] ALIGNED — this rung adds the tile garden (pure-core derivation + thin ES-module renderer on index.html), with zero LLM, zero network, zero bundler, consistent with the static GitHub Pages deployment and the pure-core discipline. Shared Community Mosaic and art-card export are explicitly deferred (see Exclusions).

## Charter
`game_help` lane rules in `.factory/queue_state.json` + `docs/Glyph Garden - Device-Native Delight Spec.md` (G1–G4, BG1–BG4, Anti-Coercion) + Binding Constraints §2.4 and §7. Design constraints that bind this ticket: the TWO-LEDGER LAW is the feature — the garden derives from the points ledger and must never write to it, never affect it, and never carry cash-surface vocabulary (the closed export allowlist + source grep in `src/core/points.test.ts` still gate the whole core).

## Goal
Ship a deterministic tile garden: `src/core/garden.ts` (pure, framework-free) derives a garden layout from a `LedgerState` — one tile per logged mission, tile motif from the mission category, visual size/intensity from the mission's points, adjacency blooms when same-category tiles sit next to each other (G2: presentation data only, zero point effect). `site/garden.js` (thin ES module, no framework/fetch) renders that data on `site/index.html` from the existing localStorage ledger. Same ledger bytes → same garden, byte-for-byte, forever (determinism is a test gate).

## Stages (probe → RED → GREEN → receipt)
- stage-0 (disruption 0): Run `npm run typecheck && npm test` to confirm green baseline (measured 54/54 at ticket time, HEAD `dd07b78`). Confirm catalog is 48 missions / 8 categories. Confirm `src/core/garden.ts` does not exist and `site/index.html` has no garden section.
- stage-1 RED: Add tests in `src/core/garden.test.ts` asserting:
  1. **Determinism (the oracle):** for the same `LedgerState` entries array (same order, same ids) and same day string, `deriveGarden(...)` returns deep-equal output across repeated calls; no `Date.now()`/`Math.random()` anywhere in `garden.ts` (source grep).
  2. **G1 — derived only from ledger state:** the derivation takes `(entries, day)` and nothing else; two ledgers differing ONLY by logged missions produce different gardens; adding a garden call NEVER mutates the input `LedgerState` (deep-freeze the input in the test).
  3. **G2 — visual-only synergies:** adjacency blooms change NOTHING numeric: for any ledger, `getTotal(ledger)` before and after `deriveGarden` is identical, and the garden output contains no point-value fields beyond display copies already present in the entries; `garden.ts` source contains none of the banned cash-surface vocabulary (extend the existing `src/core/points.test.ts` banned-word regex run to garden.ts).
  4. **G3 — local-only:** `garden.ts` and `site/garden.js` contain no `fetch`, `XMLHttpRequest`, `WebSocket`, user-id, or account references (source grep); the renderer reads the existing localStorage ledger key only.
  5. **Category coverage:** every canonical category (from `content/collections/missions.json`, asserted against `getMissions()`) maps to a distinct tile motif; unknown/missing categories fall back to a default motif (never crash).
  6. **Edges:** empty ledger → empty garden (no crash); 1 entry → 1 tile; blooms only appear when ≥2 same-category tiles are adjacent.
  7. **Allowlist discipline:** any new core export (`deriveGarden`, `GardenTile`, ...) is added to the closed export allowlist in `src/core/points.test.ts` DELIBERATELY in the same change; the TWO-LEDGER grep gate still passes.
  8. **Dist shipping:** `buildGhowSite` ships `site/garden.js` (and any garden config) into `dist/` with deterministic `manifestSha256`.
  Confirm the new tests FAIL on the current tree.
- stage-2 GREEN:
  - Author `src/core/garden.ts`: pure derivation — FNV-1a (or similar) content hash of the entries string seeds a mulberry32 PRNG; deterministic spiral/grid placement; tile motif per category; bloom markers for adjacent same-category pairs. NO side effects, NO imports beyond `./points`.
  - Extend the export allowlist in `src/core/points.test.ts` with the new garden exports.
  - Author `site/garden.js`: thin ES module that reads the localStorage ledger, calls the compiled garden derivation (compiled alongside `points.js` into `site/`), renders SVG/DOM tiles above the mission list. No framework, no fetch, no LLM. Garden updates when a mission is logged (same tap-to-log event path rung004 used — do not modify glyphbot/chat).
  - Wire a garden section into `site/index.html` (locked copy below).
  - Update `scripts/cms.mjs` (`buildGhowSite`) to ship the garden module into `dist/` with stable `manifestSha256`.
  - Run `npm run typecheck && npm test && npm run cms:validate && npm run cms:build`.
- stage-3: Write receipt `.factory/receipts/rung5_glyph_garden.md`, mark `rung005` `LANDED` in `.factory/queue_state.json`, commit exact staged files only.

## Locked copy (receipts-not-claims: only shipped surfaces referenced)
- **Garden section:** heading `Your garden` — subline `Each tile is a mission you logged.` (BG1: shows tiles EARNED — distance covered — never a "% to next level" gap or remaining count). No account, no cost, no comparison to other players, no share prompt beyond what exists.
- **NO social promises:** no "see the community mosaic" CTA — the Shared Community Mosaic is a later rung (rung004 made the same honest cut for audio). No print/art-card CTA — export is a later rung.
- **NO point-spend copy:** the garden cannot be bought, expanded by purchase, or gifted; nothing in the copy implies otherwise.

## Exclusions (explicitly deferred, do not build in this rung)
- Shared Community Mosaic (`{category, day}` opt-in upload) — later rung.
- Art-card / print export (G4) — later rung.
- Audio, TTS, any LLM/intent routing (glyphbot on `site/chat.html` is shipped and must not be modified).
- Any change to point values, catalog ids, or the verification schema.

## Constraints
- Lane rules apply (see `.factory/queue_state.json`): RED-first gates, receipt with proof-limiting section, zero bundler/CDN.
- Do NOT touch `src/chat.test.ts`, `src/server.ts` beyond dist shipping, `site/chat.html`, `site/chat.js`, `site/vendor/glyphbot/**`, `site/opening.js`, or `site/phone-picker.js`.
- Do NOT break existing tests in `src/chat.test.ts`, `src/cms.test.ts`, `src/server.test.ts`, `src/opening.test.ts`, `src/core/points.test.ts` (54/54 at ticket time).
- Core discipline: `src/core/garden.ts` imports only from `./points`; no DOM, no localStorage, no window in core.
- No telemetry, no network calls, no new runtime dependencies.

## Measured state (do not re-derive)
- Baseline at ticket time (2026-12-30): `npm run typecheck` clean, `npm test` 54/54, working tree clean (scaffolding committed in `a7634c2`), HEAD `dd07b78`, queue zero OPEN/IN_PROGRESS (4 rungs LANDED).
- Core surface: `src/core/points.ts` exports `LedgerEntry`/`LedgerState`/`MissionSummary`/`MissionInfo`/`createLedger`/`addPoints`/`getTotal`/`getMissionPoints`/`getMissions`; ledger lives in localStorage (`ghow-ledger-v1`).
- rung004 shipped opening FSM + phone picker on `site/index.html` (commits `a3da139`..`dd07b78`); `site/index.html` wires both above the mission list — garden section joins them.
- Zero garden/mosaic presence on site (grep measured 2026-12-30).

## Receipt skeleton (first-pass format — fill on landing)
Copy this skeleton to `.factory/receipts/rung5_glyph_garden.md`; replace every `<...>` and delete nothing.

# RECEIPT — rung005: Glyph Garden tile garden

## What PASS proves
<one paragraph: determinism oracle + G1 ledger-only derivation + G2 visual-only synergies + G3 local-only + category coverage + allowlist discipline + dist manifest, all as affirmative invariants>

## Commands and outputs (paired in the same fence)
```bash
npm run typecheck
<actual output>
npm test
<actual output>
npm run cms:validate
<actual output>
npm run cms:build -- --generated-at <fixed timestamp>
<actual output>
```

## What this does NOT prove (proof-limiting section — required)
- Does not prove the garden *feels* delightful — no live-user data exists; the Dorfromantik/cozy groundings come from the spec doc, not measurements of this site.
- Does not exercise mobile-browser rendering (no device matrix run); the garden is static SVG/DOM validated by unit gates only.
- Does not ship the Shared Community Mosaic, art-card export, or any social surface (explicitly deferred rungs).
- Does not prove determinism ACROSS browsers/engines (pure integer math is engine-stable, but no cross-engine matrix was run).

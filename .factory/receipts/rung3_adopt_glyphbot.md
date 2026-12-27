# RECEIPT — rung003: v0.3.1 Adopt glyphbot in site/chat.js & site/chat.html

## What PASS proves

`site/chat.js` is now a thin re-export facade over the vendored zero-dependency
`glyphbot` v0.2.0 ESM runtime (`site/vendor/glyphbot/`); the duplicated BM25
implementation and the hardcoded `const INTENT_ROUTES` array are gone. A
DISTINCT-INPUT gate proves `createRetriever` consumes intent routes from
`indexData.routes` (not a hardcoded table): two retrievers identical except for
their custom route `constraintIds` route the same probe query to different
constraints (C5 vs C7). `guardIndex` is exported and fails closed on malformed
bundles — a duplicate constraint ID throws with `DUPLICATE_ID` and a route
targeting an unknown constraint throws with `ROUTE_TARGET` — while the real
production bundle (`site/data/chat_index.json`, 20 routes / 44 constraints /
131 chunks) passes the gate. `site/chat.html` initializes Tier 1 through
`createBrowserHarness({ indexUrl: './data/chat_index.json' })`, so every page
load validates the index fail-closed via `guardIndex()` and any rejection
surfaces in the status pill; status pills report passages, constraints, intent
routes, verified corpus IDs, and WebGPU/Tier-2 state. `buildGhowSite` walks
`site/vendor/glyphbot/**` and ships every module into `dist/vendor/glyphbot/...`
with entries in `api/v1/manifest.json`, keeping GitHub Pages static deployment
zero-bundler and zero-CDN, and `manifestSha256` stays deterministic (identical
across repeated builds with a pinned `generatedAt`, asserted by the repro
test). The built `dist/` tree was smoke-imported end-to-end: `guardIndex`
passes, the 20 index routes are consumed, and "false report?" routes to C3.

## Commands and outputs (paired in the same fence)

```bash
npm run typecheck
> the-game-to-help-our-world@0.1.0 typecheck
> tsc --noEmit
rc=0
npm test
> the-game-to-help-our-world@0.1.0 test
> vitest run

 RUN  v5.1.2 /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world

 Test Files  4 passed (4)
      Tests  40 passed (40)
rc=0
npm run cms:validate
> the-game-to-help-our-world@0.1.0 cms:validate
> node scripts/cms.mjs validate

GlyphPress validation PASSED (8 categories, 5 articles, 48 missions).
rc=0
npm run cms:build -- --generated-at 2026-12-26T00:00:00.000Z
> the-game-to-help-our-world@0.1.0 cms:build
> node scripts/cms.mjs build --generated-at 2026-12-26T00:00:00.000Z

Built 50 files -> /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world/dist
  Game UI:      index.html + points.js + chat.html (pure-core ledger + Tier 1 RAG + vendored glyphbot)
  CMS Hub:      portal.html + admin/index.html
  Hilbert grid: 8x8 (order 3, 63 tiles)
  VCC SHA-256:  bf1c99e8bb995a5db9c4ac5fd4c7e52169b4fe7ccbf6dc7baa267a91a37bde57
rc=0
```

RED-first evidence (commit `59ee6d8`): all three new gates measured RED on the
pre-adoption tree — `3 failed | 37 passed (40)` with
`× site/chat.js no longer hardcodes INTENT_ROUTES …`,
`× guardIndex is exported … rejects malformed bundles fail-closed`,
`× buildGhowSite vendors the glyphbot ESM modules …`.

## What this does NOT prove (proof-limiting section — required)

- Does not exercise live browser WebGPU download/inference of a real MLC
  checkpoint (Tier-2 WebLLM remains progressive opt-in; v0.3.3 covers the live
  browser GPU matrix).
- Vendored `site/vendor/glyphbot/` is a snapshot of `glyphbot` v0.2.0 and must
  be re-synced when `glyphbot` ships v0.4+.
- Does not prove a real browser DOM session (status-pill rendering was reviewed
  statically; `askTier1` was exercised in Node, not under a live page).

# RECEIPT — rung005: Glyph Garden tile garden

## What PASS proves
The Glyph Garden is shipped as affirmative invariants, not claims. The determinism oracle holds: `deriveGarden(entries, day)` returns deep-equal output across repeated calls for the same ledger bytes, and the `garden.ts` source contains no `Date.now()`/`Math.random()` (source-grepped inside the gate, not eyeballed). G1 holds: the derivation signature takes only `(entries, day)`, two ledgers differing only by logged missions produce different gardens, and `deriveGarden` never mutates a deep-frozen input ledger. G2 holds: adjacency blooms change nothing numeric (`getTotal` identical before/after), the garden output carries no point-value fields beyond structural display fields, and the banned cash-surface vocabulary grep now also covers `garden.ts`. G3 holds: `garden.ts`, `site/garden.js`, and the compiled `site/garden-core.js` are gate-grepped for zero `fetch`/`XMLHttpRequest`/`WebSocket`/user-id/account surface; the renderer reads only the existing `ghow-ledger-v1` localStorage key. Category coverage: all 8 canonical categories (asserted against `getMissions()` / the 48-mission catalog) map to distinct tile motifs; unknown/missing categories fall back without crashing. Edges: empty ledger → empty garden, 1 entry → 1 unbloomed tile, blooms only on ≥2 orthogonally adjacent same-category tiles. Allowlist discipline: the new core export (`deriveGarden` + `GardenTile`/`GardenBloom` types) was added to the closed export allowlist in `src/core/points.test.ts` deliberately in the RED commit (`4a9bd10`), and the TWO-LEDGER grep gate still passes. Dist shipping: `buildGhowSite` ships `garden.js` + `garden-core.js` with deterministic `manifestSha256` (VCC SHA-256 stable across builds, including a fixed `--generated-at`).

## Commands and outputs (paired in the same fence)
```bash
npm run typecheck
# > the-game-to-help-our-world@0.1.0 typecheck
# > tsc --noEmit
# (exit 0, no output — clean)

npm test
# > vitest run
#  RUN  v5.1.2 /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world
#  Test Files  6 passed (6)
#       Tests  72 passed (72)
#  Duration  1.95s (tests 97%, import 2%)
# (54 baseline at ticket time + 18 new garden gates = 72; 18 gate names verbatim in src/core/garden.test.ts: determinism x2, G1 x3, G2 x3, G3 x3, category x2, edges x3, dist ship x1, index wiring x1)

npm run cms:validate
# > node scripts/cms.mjs validate
# GlyphPress validation PASSED (8 categories, 5 articles, 48 missions).

npm run cms:build -- --generated-at 2026-12-31T12:00:00.000Z
# > node scripts/cms.mjs build --generated-at 2026-12-31T12:00:00.000Z
# Built 56 files -> /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world/dist
#   Game UI:      index.html + points.js + garden.js + chat.html (pure-core ledger + tile garden + Tier 1 RAG + vendored glyphbot)
#   CMS Hub:      portal.html + admin/index.html
#   Hilbert grid: 8x8 (order 3, 63 tiles)
#   VCC SHA-256:  bf1c99e8bb995a5db9c4ac5fd4c7e52169b4fe7ccbf6dc7baa267a91a37bde57
# dist/api/v1/manifest.json "files" contains garden-core.js (5207 B, sha f93660a7e35b9e0c...) and garden.js (4710 B, sha ce265042d4eec22a...);
# the VCC SHA-256 is identical with and without the --generated-at flag (bf1c99e8...), confirming deterministic manifest.
```

## What this does NOT prove (proof-limiting section — required)
- Does not prove the garden *feels* delightful — no live-user data exists; the Dorfromantik/cozy groundings come from the spec doc, not measurements of this site.
- Does not exercise mobile-browser rendering (no device matrix run); the garden is static SVG/DOM validated by unit gates only.
- Does not ship the Shared Community Mosaic, art-card export, or any social surface (explicitly deferred rungs).
- Does not prove determinism ACROSS browsers/engines (pure integer math is engine-stable, but no cross-engine matrix was run).
- RED-first evidence is commit-order provenance (`4a9bd10` added the 18 failing gates before `8107e0b`/`b3f0301` implemented core + site), not a re-executed RED run in this session — the RED tree no longer exists at HEAD.

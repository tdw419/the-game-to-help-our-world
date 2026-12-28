# RECEIPT — rung004: Honest Binary Opening Screen + phone picker

## What PASS proves

`site/index.html` now ships an honest binary opening flow driven by a pure
deterministic JSON FSM (`site/data/opening_flow.json`) executed by a thin ES
module runner (`site/opening.js`), plus a deterministic "One thing from your
phone right now" single-card picker (`site/phone-picker.js` +
`site/data/phone_picker.json`), rendered above the mission list. All gates are
affirmative invariants measured in `src/opening.test.ts` (14 new tests, 54/54
total): (1) FSM VALIDITY — every transition target is a declared state,
`entry_prompt` has exactly 2 exits, the graph is acyclic and terminates in exit
states, and the JSON contains no `fetch`, `XMLHttpRequest`, `llm`, `ollama`, or
URL-loading fields; (2) DIGNITY — the "Not right now" branch and all its
descendants contain none of the banned guilt/confirmshaming vocabulary
(case-insensitive), every button routes to a real destination, the
`mission_preview` CTA routes to the existing tap-to-log ledger write
(`logMission` shared path), and the explainer links only to the shipped
`how-missions-work` article page and dismissal; (3) ONE-TIME DISCIPLINE —
dismissal persists under localStorage key `ghow-opening-v1`, a dismissed flow
never re-prompts on reload, and the runner contains no re-ask/nag scheduling
(call-shaped gate) and writes localStorage only through the single dismissal
key; (4) PICKER DETERMINISM — identical ledger + day inputs yield an identical
mission across runs (>=6 distinct day keys), selection always comes from the
build-time device-doable set (verification method ∈ {honor system, screenshot,
link, reflection, documentation, video demonstration}; points 3–8 mapped to
"5 minutes, from your phone", 10–15 to "10–15 minutes", >=20 excluded), the
config list is generated from the canonical `content/collections/missions.json`
by that rule and asserted equal (no hardcoded id drift), reshuffle cycles
without repeats until exhaustion, and already-logged missions are deprioritized;
(5) DIST SHIPPING — `buildGhowSite` ships `opening_flow.json`,
`phone_picker.json`, `site/opening.js`, and `site/phone-picker.js` into `dist/`
with entries in `api/v1/manifest.json`, and `manifestSha256` is deterministic
(identical across two rebuilds with the same pinned `generatedAt`). RED-first
evidence: at the claim commit `0026059` the gate file was present and the
implementation absent, and the suite failed with
`Error: Cannot find module '../site/opening.js'` before any GREEN code landed.
`src/core/` is untouched (no new exports, allowlist unchanged); `site/chat.html`,
`site/chat.js`, and `site/vendor/glyphbot/**` are untouched; no LLM, no network
calls, no bundler, no CDN.

## Commands and outputs (paired in the same fence)

```bash
cd /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world
npm run typecheck
> the-game-to-help-our-world@0.1.0 typecheck
> tsc --noEmit
rc=0
npm test
> the-game-to-help-our-world@0.1.0 test
> vitest run

 RUN  v5.1.2 /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world

 Test Files  5 passed (5)
      Tests  54 passed (54)
   Start at  18:20:30
   Duration  1.16s (tests 88%, transform 8%, import 3%, worker 1%)
rc=0
npm run cms:validate
> the-game-to-help-our-world@0.1.0 cms:validate
> node scripts/cms.mjs validate

GlyphPress validation PASSED (8 categories, 5 articles, 48 missions).
rc=0
npm run cms:build -- --generated-at 2026-12-27T00:00:00.000Z
> the-game-to-help-our-world@0.1.0 cms:build
> node scripts/cms.mjs build --generated-at 2026-12-27T00:00:00.000Z

Built 54 files -> /home/jericho/projects/zion/projects/the-game-to-help-our-world/the-game-to-help-our-world/dist
  Game UI:      index.html + points.js + chat.html (pure-core ledger + Tier 1 RAG + vendored glyphbot)
  CMS Hub:      portal.html + admin/index.html
  Hilbert grid: 8x8 (order 3, 63 tiles)
  VCC SHA-256:  bf1c99e8bb995a5db9c4ac5fd4c7e52169b4fe7ccbf6dc7baa267a91a37bde57
rc=0
# manifestSha256 determinism: second identical rebuild, hashes compared
grep -o '"manifestSha256": "[^"]*"' dist/api/v1/manifest.json   # run 1
"manifestSha256": "bf1c99e8bb995a5db9c4ac5fd4c7e52169b4fe7ccbf6dc7baa267a91a37bde57"
npm run cms:build -- --generated-at 2026-12-27T00:00:00.000Z >/dev/null && grep -o '"manifestSha256": "[^"]*"' dist/api/v1/manifest.json   # run 2
"manifestSha256": "bf1c99e8bb995a5db9c4ac5fd4c7e52169b4fe7ccbf6dc7baa267a91a37bde57"
# identical -> DETERMINISTIC_SHA=PASS
ls dist/data/opening_flow.json dist/data/phone_picker.json dist/opening.js dist/phone-picker.js
dist/opening.js
dist/phone-picker.js

dist/data/:
chat_index.json
opening_flow.json
phone_picker.json
# all four artifacts shipped
```

RED-first leg (implementation deliberately absent at claim commit 0026059,
measured in a detached throwaway worktree, removed after capture):

```bash
cd /home/jericho/.hermes/cache/scratch/rung004-red
git checkout --detach 0026059
npx vitest run src/opening.test.ts
 FAIL  src/opening.test.ts [ src/opening.test.ts ]
Error: Cannot find module '../site/opening.js' imported from /home/jericho/.hermes/cache/scratch/rung004-red/src/opening.test.ts
 ❯ src/opening.test.ts:27:1
# rc!=0: the gate is RED before the fix — the negative leg can fail
```

## What this does NOT prove (proof-limiting section — required)

- Does not prove the opening flow *feels* delightful or converts — no live-user
  A/B data exists; the flow's behavioral groundings (Loewenstein
  information-gap, Foot-in-the-door) come from the research docs, not from
  measurements of this site.
- Does not exercise mobile-browser rendering (no device matrix run); the flow
  is static HTML/JS validated by unit gates only, and the module-import
  attribute (`with { type: 'json' }`) behavior was asserted in source/tests,
  not on real devices.
- Does not add any coercion-gate validator to `cms:validate` (dignity gates are
  unit-level here; a build-time policy gate is a later rung).
- Does not prove the picker's day-seeded selection matches user expectation of
  variety across many days — determinism was sampled across 6 distinct day
  keys, not exhaustively across all future dates.
- Does not exercise the page end-to-end in a real browser DOM (the runner's
  event wiring is asserted structurally; a headless-browser interaction test
  is a later rung).

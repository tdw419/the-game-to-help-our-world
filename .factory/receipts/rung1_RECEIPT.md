# RECEIPT — rung1: Pure-Core Points Ledger + Test Harness

## What PASS proves
The repo now has a framework-free TypeScript pure-core points ledger
(`src/core/points.ts`) behind a deterministic vitest harness (`npm test`),
proven RED-first: the six gate tests were committed and shown failing before
the implementation existed, then shown passing (exit 0, 6/6) once it landed.
The two-ledger law is enforced in code by a closed four-name export allowlist
test plus a source grep with zero matches for banned vocabulary, and the
module is importable with zero React/DOM/network deps (purity grep in the
same law test, plus a clean strict `tsc -p tsconfig.json`).

## Commands and outputs (paired in the same fence)

Stage-0 probe (repo root):
```bash
node --version && npm --version
# v26.7.0
# 11.19.0
```

Install pinned dev-deps (typescript + vitest only):
```bash
npm install --save-dev typescript vitest
# found 0 vulnerabilities (vitest 5.1.2, typescript latest at install)
```

RED leg (before src/core/points.ts existed; commit 1266415):
```bash
npm test
# RUN  v5.1.2
#  FAIL  src/core/points.test.ts [ src/core/points.test.ts ]
# Error: Cannot find module './points' imported from
#   .../the-game-to-help-our-world/src/core/points.test.ts
# Test Files  1 failed (1)
# Tests  no tests
# RED run exit=1
```

GREEN leg (after commit 92298dc):
```bash
npx tsc -p tsconfig.json; echo "tsc rc=$?"
npm test
# tsc rc=0
# RUN  v5.1.2
#  Test Files  1 passed (1)
#  Tests  6 passed (6)
# GREEN exit=0
```

Gate rerun at the GREEN tree (final source state, no source changes after):
```bash
npm test
#  Test Files  1 passed (1)
#  Tests  6 passed (6)
```

## Two-ledger law checks
- `enforces the two-ledger law: closed export allowlist, no cash/usd/convert/transfer surface`
  asserts `Object.keys(module)` equals exactly
  `['addPoints','createLedger','getMissionPoints','getTotal']`, that the
  module source contains zero matches for
  `usd|cash|convert|transfer|fiat|redeem|payout|withdraw` (word-boundary,
  case-insensitive), and zero React/DOM/network surface
  (`react|react-dom|node:http|node:https|node:net` imports, `fetch(`,
  `XMLHttpRequest`, `document.`, `window.`).
- The mission set is a closed allowlist; unknown ids (including a
  deliberately money-flavored id) throw and leave totals untouched.

## What this does NOT prove (proof-limiting section — required)
- No persistence layer exists yet: JSON round-trip is proven in-memory only;
  no file/network storage is exercised.
- Streaks are computed lazily from entries; no time-source was injected, so
  "day" semantics are whatever ISO date strings callers pass — no test
  covers clock tampering or timezone shifts beyond identical-string days.
- The 3–30 range and per-mission caps are enforced, but the canonical
  mission set (12 missions) is a hand-picked subset of missions.md, not a
  complete census; mission registration/extension flow is unproven.
- Anti-abuse (rate limiting, attestation, sybil resistance) is entirely
  out of scope of this rung.
- The source-grep law test inspects points.ts only; future src/core/
  modules are not yet covered by any law gate.
- RED evidence shows the suite failing on missing module; individual law
  assertions were not each independently proven RED.

## Landed commits
- 6e60521 claim (IN_PROGRESS)
- 1266415 RED: harness + tests, suite failing
- 92298dc GREEN: implementation, 6/6 pass, tsc clean
- 73524ac LANDED: this receipt + queue_state (rung1 commit field = 92298dc)
- 42908d3 follow-up: law-test source read via vitest ?raw (no semantics changed; final gate 6/6 at this HEAD)

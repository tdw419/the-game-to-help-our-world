# TICKET — rung2: Phone-Reachable Web Shell (LAN server for the points ledger)

## Section 0: Horizon Coherence (scheduled vs measured)
- **What was scheduled:** rung1 landed the pure-core points ledger + vitest harness. The product is WEB-FIRST (standing architecture decision): next unit is making the core visible in a browser — specifically a phone on the laptop's WiFi hotspot (laptop side address 10.42.0.1, NetworkManager shared mode).
- **What the silicon measured:** repo has `src/core/points.ts` (LANDED rung1) and vitest; no server exists yet.
- **Divergence check:**
  - [x] ALIGNED — this rung adds the thin adapter the web-first plan calls for.

## Charter
`spec-kit-merged.md` (web-first plan, boring backend), `CLAUDE.md` (SDD flow), `docs/Housing-Welfare Game Bridge - Binding Constraints.md`.

## Goal
Add a zero-runtime-dependency Node HTTP server (`src/server.ts`, Node v26 runs TS natively) that:
1. Serves a static, phone-friendly shell page (`/`) — big tap targets, no framework, no build step.
2. Exposes `GET /api/total` returning the live points-ledger total as JSON from the rung1 core (import `src/core/points.ts` — the core stays untouched).
3. Binds `0.0.0.0:7777` so a device on the hotspot subnet (10.42.0.x) can open `http://10.42.0.1:7777`.
4. Logs one line on start: `listening on port 7777`.

## Standing architecture laws (binding, do not violate)
- Pure core stays framework-free and untouched; `src/server.ts` is a THIN adapter (Node built-in `http` only — zero npm runtime deps).
- TWO-LEDGER LAW: nothing in the server surface converts, transfers, or cashes out points.
- Public repo hygiene: NEVER write absolute `/home/<user>/...` paths in code, tests, tickets, or receipts.
- Commit strictly by explicit paths.

## Stages (probe → RED → GREEN → receipt)
- **stage-1 RED:** Add `src/server.test.ts` (vitest, which is already the test harness):
  1. Starting the server on an ephemeral port, `GET /` returns 200 with `text/html` content containing `Game to Help Our World`.
  2. `GET /api/total` returns 200 with JSON containing a numeric `total` field.
  3. `GET /api/nope` returns 404.
  Confirm `npm test` FAILS (RED) because `src/server.ts` does not exist.
- **stage-2 GREEN:** Implement `src/server.ts` (export a `startServer(port)` returning the server handle for tests; auto-start only when run directly). All tests pass. Also verify manually: `node src/server.ts &` then `curl -s http://127.0.0.1:7777/api/total` returns JSON, then kill it.
- **stage-3:** Write `.factory/receipts/rung2_web_shell.md` (gate evidence: RED + GREEN output tails, real commit SHA), update `.factory/queue_state.json` (`status=LANDED`), commit by explicit paths.

## GREEN definition
`npm test` exits 0 including the three new server tests (≥9 tests total). Server binds `0.0.0.0` (test asserts the handle's address is `0.0.0.0`).

## Failure evidence
`npm test` non-zero, any server test failing, server importing an npm runtime dep, or the core module modified — gate failure; receipt quotes failing output verbatim.

## Measured state (do not re-derive)
- Laptop hotspot side: `10.42.0.1/24` (phone target URL after this rung: `http://10.42.0.1:7777`).
- Node v26.7.0 runs TypeScript natively — no tsx/ts-node, no build step.
- rung1 baseline: pure-core points ledger LANDED (see `.factory/receipts/rung1_points_ledger.md`).

## Receipt skeleton (first-pass format — fill on landing)
```markdown
# RECEIPT — rung2: Phone-Reachable Web Shell
- Landed commit: <sha>
- Gate: `npm test` → exit 0, <N> tests
- RED evidence: <failing output tail>
- GREEN evidence: <passing output tail>
- Phone check: http://10.42.0.1:7777 reachable from hotspot subnet
```

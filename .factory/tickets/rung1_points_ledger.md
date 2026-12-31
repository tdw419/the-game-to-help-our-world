# TICKET — rung1: Bootstrap Pure-Core Points Ledger (TypeScript) + Deterministic Test Harness

## Section 0: Horizon Coherence (scheduled vs measured)
- **What was scheduled:** The lane was just initialized (HEAD at init: 8d2bfa6). The repo holds design/spec artifacts only (missions.md, rewards.md, spec-kit docs) — no code, no test suite, no build toolchain. This rung lays the foundation every later rung builds on.
- **What the silicon measured:** `ls` at HEAD 8d2bfa6: no `package.json`, no `src/`, no tests. Node v26.7.0 and npm 11.19.0 are on PATH.
- **Divergence check:**
  - [x] ALIGNED — bootstrap rung, GREEN defined per-rung below.

## Charter
`missions.md` (points idiom: small numbers 3–30, verification method per mission), `docs/Housing-Welfare Game Bridge - Binding Constraints.md` (24 hard constraints — points law is binding), `spec-kit-merged.md` (web-first plan), `CLAUDE.md` (spec-kit SDD flow).

## Goal
Create a framework-free TypeScript pure-core package under `src/core/` with a **points ledger** as its first module, plus a deterministic vitest test harness at the repo root (`npm test` is THE gate command from this rung forward). The TWO-LEDGER LAW is enforced in code and tests from day one.

## Standing architecture laws (binding, do not violate)
- WEB-FIRST: pure core is plain TypeScript with ZERO React/DOM imports; adapters come later.
- TWO-LEDGER LAW: game points are status only — NO fiat cash-out, NO cross-platform portability, NO P2P transfer, NO conversion rate may exist in the API surface.
- Pure-core discipline: `src/core/` has no framework deps; it must be importable by a thin adapter later.
- Public repo hygiene: NEVER write absolute `/home/<user>/...` paths in code, tests, tickets, or receipts.
- Commit strictly by explicit paths (`git add <paths>`); never broad-add.

## Stages (probe → RED → GREEN → receipt)
- **stage-0 (disruption 0):** Read `missions.md` point values and the binding-constraints doc's points-law rows. Confirm `npm --version` works.
- **stage-1 RED:** Create `package.json` with `"test": "vitest run"` and dev-deps `typescript` + `vitest` only. Write `src/core/points.test.ts` (tests FIRST, no implementation yet) asserting:
  1. Adding points for a mission (3–30 range honored) accumulates a correct total.
  2. Rejecting negative point amounts (totals can never decrease via add).
  3. Rejecting unknown mission ids (ledger has a known-mission set).
  4. **Two-ledger law:** the module's public export surface contains NO fiat/cash/conversion/transfer functions — assert exported names match a closed allowlist (`createLedger`, `addPoints`, `getTotal`, `getMissionPoints`) and that grepping the module source for `usd`/`cash`/`convert`/`transfer` finds nothing.
  5. A streak helper: consecutive-day adds produce an increasing streak; a same-day re-add does not.
  6. Ledger state is serializable to plain JSON and round-trips losslessly (progress-image/bytes emission comes later; persistence must be data-only).
  Run `npm install` then `npm test` — confirm it FAILS (RED) because `src/core/points.ts` does not exist.
- **stage-2 GREEN:** Implement `src/core/points.ts` satisfying all tests. Run `npm test` — all tests pass. Do NOT add React, DOM APIs, network calls, or any runtime dependency to `src/core/`.
- **stage-3:** Write `.factory/receipts/rung1_points_ledger.md` (what landed, gate evidence: real `npm test` output tail, commit SHA), update `.factory/queue_state.json` (`status=LANDED`, real commit SHA), commit by explicit paths.

## GREEN definition (per-rung — repo has no root test suite before this rung)
`npm test` exits 0 with at least 6 passing tests; RED proven first (at least one failing test before `src/core/points.ts` exists). Receipt must include the real output tail of both the RED run and the GREEN run.

## Failure evidence (what a gate failure looks like)
`npm test` exit code non-zero, or fewer than 6 tests collected, or a test asserting the two-ledger law fails, or `src/core/` imports react/dom/network — any of these = gate failure, receipt must quote the failing output verbatim.

## Measured state (do not re-derive)
- Baseline HEAD: `8d2bfa6` (docs landed; tree clean except `templates/` and the workspace file, both intentionally untracked — leave them).
- Node v26.7.0, npm 11.19.0 on PATH. No package.json yet.
- Points idiom from missions.md: small numbers (3–30), named verification method per mission.

## Receipt skeleton (first-pass format — fill on landing)
```markdown
# RECEIPT — rung1: Pure-Core Points Ledger + Test Harness
- Landed commit: <sha>
- Gate: `npm test` → exit 0, <N> tests
- RED evidence: <failing output tail>
- GREEN evidence: <passing output tail>
- Two-ledger law checks: <test names>
```

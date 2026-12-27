# TICKET — rung004: Honest Binary Opening Screen (deterministic JSON FSM) + "One thing from my phone" picker on site/index.html

## Section 0: Horizon Coherence (scheduled vs measured)
- **What was scheduled:** `docs/Civic Game Audio and Flowcharts.md` §"Curiosity-Driven Opening Screen UX" (4-state JSON opening flow, Loewenstein information-gap + Foot-in-the-door, dignified opt-out) and `docs/Glyph Garden - Device-Native Delight Spec.md` §2 ("One thing from my phone right now" button), with surface split per `docs/Player Feedback Design.md` (opening flow lives on index.html; chat.html untouched).
- **What the silicon measured:** `site/index.html` renders the full 48-mission card list with no opening flow and no device-doable picker; commit `c44a7cc`/`1e63909` landed glyphbot deterministic 20-route intent matching on `site/chat.html` (do not modify).
- **Divergence check:**
  - [x] ALIGNED — this rung adds the missing opening flow to index.html only, with zero LLM, zero network, zero bundler, consistent with the static GitHub Pages deployment and the pure-core discipline.

## Charter
`game_help` lane rules in `.factory/queue_state.json` + the three docs specs above. Design constraints that bind this ticket: Anti-Coercion Covenant article (live, commit `756f3f6`) — no confirmshaming, no guilt framing, exit is free; Binding Constraints §2.4 (self-vs-self; no leaderboards).

## Goal
Ship a one-time-per-browser binary opening flow (entry_prompt → mission_preview | soft_hook_explainer) driven by a pure deterministic JSON FSM executed in browser ES modules, plus a deterministic "one thing from my phone right now" single-card picker, both on `site/index.html`. `src/core/` is untouched (no new exports, allowlist unchanged). Zero LLM: the FSM is data + a thin runner; any future LLM intent routing is explicitly deferred (see Exclusions).

## Stages (probe → RED → GREEN → receipt)
- stage-0 (disruption 0): Run `npm test && npm run typecheck` to confirm green baseline (measured 40/40 at ticket time). Confirm `site/index.html` has no opening flow and no picker. Confirm `dist/` article pages exist for `how-missions-work` (used by the explainer CTA).
- stage-1 RED: Add tests in `src/opening.test.ts` asserting:
  1. `site/data/opening_flow.json` is a valid FSM: every transition target is a declared state; `entry_prompt` has exactly 2 exits; the graph is acyclic and terminates in exit states; the JSON contains no `fetch`, `XMLHttpRequest`, `llm`, `ollama`, or URL-loading fields.
  2. Dignity gates on locked copy (exact strings below): the "Not right now" branch and all its descendants contain NO confirmshaming or guilt vocabulary (banned pattern check, case-insensitive: `don'?t care`, `shame`, `guilt`, `selfish`, `disappoint`); every button's text describes its actual destination (assert `mission_preview` CTA routes to the existing tap-to-log behavior; assert explainer links only to shipped surfaces — the `how-missions-work` article page and dismissal).
  3. One-time discipline: the runner persists dismissal in localStorage (`ghow-opening-v1`) and a dismissed flow never re-prompts on reload; no re-ask or nag logic exists anywhere in the runner.
  4. Picker determinism: given identical ledger + day inputs, the selected mission is identical across runs; selection always comes from the build-time device-doable set (see rule below); reshuffle cycles without repeats until the set is exhausted; already-logged missions are deprioritized.
  5. `buildGhowSite` ships `site/data/opening_flow.json`, the picker config, and the new ES modules into `dist/` and `api/v1/manifest.json` with deterministic `manifestSha256`.
  Confirm the new tests FAIL on the current tree.
- stage-2 GREEN:
  - Author `site/data/opening_flow.json` (FSM states + locked copy below).
  - Author `site/opening.js`: thin ES-module FSM runner (render state, handle button transitions, persist dismissal). No framework, no fetch, no LLM.
  - Author `site/phone-picker.js` + build-time picker config: deterministic single-card selection with reshuffle. Device-doable rule (encoded in the build step that emits the config from the canonical catalog): verification method ∈ {honor system, screenshot, link, reflection, documentation, video demonstration}; effort label derived from points (3–8 → "5 minutes, from your phone"; 10–15 → "10–15 minutes"; ≥20 → excluded from the picker). No hardcoded mission-id drift: the list is generated from `content/collections/missions.json` by that rule and asserted equal in tests.
  - Wire into `site/index.html`: opening flow renders before the mission list on first visit only; picker card renders above the mission list.
  - Update `scripts/cms.mjs` (`buildGhowSite`) to include the new data + JS in `dist/` with stable `manifestSha256`.
  - Run `npm test && npm run typecheck && npm run cms:validate && npm run cms:build`.
- stage-3: Write receipt `.factory/receipts/rung4_opening_fsm_and_phone_picker.md`, mark `rung004` `LANDED` in `.factory/queue_state.json`, commit exact staged files only (leave pre-existing untracked files untouched).

## Locked copy (receipts-not-claims: only shipped surfaces referenced)
- **entry_prompt:** heading "One small thing today?" — subline "A 5-minute, real-world action you can do right now. No account, no cost." Buttons: `Yes — show me how` / `Not right now — just tell me what this is`.
- **mission_preview (Yes branch):** closes the curiosity gap IMMEDIATELY with ONE concrete device-doable mission from the picker (no account wall, no signup). Buttons: `Log it — done` (routes to existing tap-to-log) / `Show me another` (reshuffle).
- **soft_hook_explainer (Not-right-now branch):** two transparent sentences — who runs it (open-source, rules public in Git), what it costs ($0, no spam, opt-in pacing) — plus one proof point (48 canonical missions; points are status-only under the Two-Ledger Law). Buttons: `See how missions work` (links to the shipped `how-missions-work` article page) / `Leave quietly` (dismisses; no guilt, no re-prompt).
- **NO audio promises:** the research doc's "Listen to a 60-sec story" CTA is intentionally replaced — no TTS pipeline exists (deferred). No "see who else is doing it" CTA — the community mosaic is a later rung.

## Exclusions (explicitly deferred, do not build in this rung)
- TTS (Kokoro/Piper), audio codecs (LUFS/Opus/MMS), any audio pipeline.
- Any LLM/Ollama intent routing (chat.html's glyphbot 20-route deterministic matching is already shipped and must not be modified).
- Community mosaic, Glyph Garden renderer, feedback micro-cards (later rungs).

## Constraints
- Lane rules apply (see `.factory/queue_state.json`): RED-first gates, receipt with proof-limiting section, zero bundler/CDN.
- Do NOT touch `src/core/` (closed export allowlist unchanged), `site/chat.html`, `site/chat.js`, or `site/vendor/glyphbot/**`.
- Do NOT break existing tests in `src/chat.test.ts`, `src/cms.test.ts`, `src/server.test.ts`, `src/core/points.test.ts`.
- One-time prompt discipline: never nag, never re-ask a dismissed flow.
- No telemetry beyond localStorage presentation state; no network calls.

## Measured state (do not re-derive)
- Catalog: 48 missions, 8 categories, live on origin (commit `e956cf3` + pushed successors); `points.js` serves 48 on the live site.
- Baseline at ticket time: `npm run typecheck` clean, `npm test` 40/40, working tree clean, main 7 commits ahead of origin/main (push pending operator GO).
- glyphbot v0.2.0 deterministic routing shipped on `site/chat.html` (rung003, commit `1e63909`).

## Receipt skeleton (first-pass format — fill on landing)
Copy this skeleton to `.factory/receipts/rung4_opening_fsm_and_phone_picker.md`; replace every `<...>` and delete nothing.

# RECEIPT — rung004: Honest Binary Opening Screen + phone picker

## What PASS proves
<one paragraph: FSM validity + dignity gates + one-time discipline + picker determinism + dist/ manifest, all as affirmative invariants>

## Commands and outputs (paired in the same fence)
```bash
npm run typecheck
<actual output>
npm test
<actual output>
npm run cms:validate
<actual output>
npm run cms:build -- --generated-at 2026-12-27T00:00:00.000Z
<actual output>
```

## What this does NOT prove (proof-limiting section — required)
- Does not prove the opening flow *feels* delightful or converts — no live-user A/B data exists; the flow's behavioral groundings (Loewenstein, Foot-in-the-door) come from the research doc, not from measurements of this site.
- Does not exercise mobile-browser rendering (no device matrix run); the flow is static HTML/JS validated by unit gates only.
- Does not add any coercion-gate validator to cms:validate (dignity gates are unit-level here; a build-time policy gate is a later rung).

# Judaism LLM Grounding - The Game to Help Our World

RAG-grounded halakhic validation of the game's design systems using the judaism_llm corpus pipeline (21k+ chunks). Each rung = probe-first lexical enumeration, verbatim quote verification, constraint-table deliverable, receipt doc. Design decisions land as numbered constraint tables with source columns, never prose essays. Binding constraints live in docs/Housing-Welfare Game Bridge - Binding Constraints.md; precedent receipt is docs/Tikkun Olam - Game Theology and Points Design.md.

**Progress:** 2/4 phases complete, 1 in progress

**Deliverables:** 3/4 complete

**Tasks:** 6/9 complete

## Scope Summary

| Phase | Status | Deliverables | LOC Target | Tests |
|-------|--------|-------------|-----------|-------|
| phase-1 Halakhic grounding of punishments.md | COMPLETE | 1/1 | - | - |
| phase-2 Mission catalog expansion from mitzvot bein adam lachaveiro | COMPLETE | 1/1 | - | - |
| phase-3 Appeals tribunal prototype (gated debate court) | FUTURE | 0/1 | - | - |
| phase-4 Onsite Static RAG Chatbot for GitHub Pages (Tier 1 + Tier 2 WebGPU) | IN PROGRESS | 1/1 | - | - |

## Dependencies

| From | To | Type | Reason |
|------|----|------|--------|
| phase-2 | phase-1 | soft | Shares the probe/verify tooling warmed up in phase-1; not blocking |
| phase-3 | phase-1 | soft | Tribunal adjudicates punishment rules, so grounding them first makes the corpus meaningful |
| phase-4 | phase-2 | soft | Completing phase-2 first lets Tier 1 index all 3 corpus-verified grounding receipts on day one |

## [x] phase-1: Halakhic grounding of punishments.md (COMPLETE)

**Goal:** Replace the vibes-only restorative-justice design with corpus-verified grounding (teshuvah, tokhachah, evidentiary law)

punishments.md is the one design doc with no tradition behind it. Run the proven Tikkun-Olam pipeline against its mechanics: self-report honesty bonuses, malicious-report deterrence, appeal tiers, steward review. Deliverable is a receipt doc (house style: findings first, verbatim blockquotes with chunk ids, verified absences flagged) plus a numbered constraint table checked into the punishments doc.

### Deliverables

- [x] **Punishment Theology receipt + constraint table** -- Receipt doc in game docs/ (sibling to Tikkun Olam doc) and a constraint table appended to punishments.md mapping each mechanic to verified sources
  - [x] `p1.t1` Lexical enumeration probes: teshuvah levels, tokhachah limits, eidut/false-witness law, majority-rule and appeal structures
    - probe transcript with excerpt windows saved under outputs/; false-positive excerpts read and counted separately
  - [x] `p1.t2` Map each punishments.md mechanic to candidate sources; probe-first verify every planned quote against its chunk id (depends: p1.t1)
    - verification pass over the FULL planned quote list before any doc prose is written
  - [x] `p1.t3` Write receipt doc + constraint table; rerun quote-gate on the finished doc (depends: p1.t2)
    - gate on assembled doc passes; cross-linked from Tikkun Olam doc reading guide
    _Files: punishments.md_
  - [x] Every quoted Hebrew span verified verbatim against the corpus by normalized substring match, then re-verified by the quote-gate against the finished doc
    _Validation: gate run transcript under outputs/; 0 unverified spans_
  - [x] Counter-traditions named as lineages, not consensus (asymmetry rule from Tikkun Olam doc)
    _Validation: doc review_
  - [x] Corpus absences stated explicitly by name with next-ingestion targets, never paraphrased from memory
    _Validation: receipt 'cannot test' section present_

### Risks

- Famous formulations may be absent from ingested slices (Sukkah-52a precedent) - quote surrounding verified gemara instead and flag the gap
- Lashon hara / mesirah material touches on reporting norms; keep readings within the game's restorative frame, do not import halakhic informant law wholesale

## [x] phase-2: Mission catalog expansion from mitzvot bein adam lachaveiro (COMPLETE)

**Goal:** Enumerate a richer mission set from interpersonal-obligation sources, each with halakhically-informed point values

missions.md is hand-built. Co-occurrence probes (the seed-covenant method: load chunks once, require two prefix-aware regexes per doc) over obligations like hashavat avedah, hachnasat orchim, bikur cholim, pidyon shevuyim, shmirat nefashot surface candidate missions with the tradition's own verification styles (witnesses, attestations, documents). Points follow the missions.md idiom: small numbers (3-30), verification method named per mission.

### Deliverables

- [x] **Candidate mission constraint table** -- Numbered table: mission, source lineage, point value, verification method, cap status (Usha one-fifth for money-kindness, uncapped for bodily kindness per Tikkun Olam doc)
  - [x] `p2.t1` Build term-set co-occurrence probes over the obligation families; read excerpt windows around every hit
    - co-occurrence counts + excerpt windows in transcript (outputs/mission_grounding_p2t1.json + p2t1_clean.json)
  - [x] `p2.t2` Emit constraint table draft; verify quotes; merge accepted rows into missions.md-adjacent doc (depends: p2.t1)
    - every row's quote verified; points in 3-30 idiom with named verification (M1-M14 in docs/Mission Catalog - Halakhic Grounding and Constraint Table.md + missions.md)
    _Files: missions.md_
  - [x] Each row cites verified corpus segments with chunk ids; money-kindness rows carry the Usha cap, body-kindness rows marked uncapped
    _Validation: quote-gate on doc (outputs/mission_grounding_docgate.json: 42/42 spans OK, 45/45 chunk IDs verified); cap column consistent with Tikkun Olam doc sections 2.1-2.2_
  - [x] No cash-out vocabulary anywhere in the mission set (TWO-LEDGER LAW)
    _Validation: grep for usd/cash/convert/transfer over receipt doc + missions.md returned 0 hits_

### Risks

- Dense retrieval drifts on short Hebrew terms - lexical enumeration only
- Some obligations map poorly to verifyable real-world missions (e.g. shmirat nefashot); drop rows rather than stretch verification methods

## [?] phase-3: Appeals tribunal prototype (gated debate court) (FUTURE)

**Goal:** Working dispute-resolution machinery: a resident disputes a steward ruling, both sides cite the game's rules with path:line receipts, gate rejects fabricated citations, judge rules

Adapt the judaism_llm gated-debate tribunal (glyph_debate/ + harness_bridge gates) to the game repo. Corpus = the game's own rules (punishments.md, missions.md, binding constraints, core TS sources); BM25 over ~1200-char chunks. Debaters + judge via ollama /api/chat, keep_alive 10m during run and explicit unload at exit. Every citation gated (MISSING_PATH / LINE_OUT_OF_RANGE / WRONG_CONTENT / OK); judge endorsement independently verified against the repo before crediting findings.

### Deliverables

- [ ] **Tribunal prototype run receipt** -- One end-to-end adjudication of a real (or staged) punishments.md dispute, with per-attempt verdicts, raw outputs, JSONL audit trace
  - [ ] `p3.t1` Build game-rules corpus (chunk + BM25) from punishments.md, missions.md, binding constraints, src/core
    - BM25 lands the right rule sections for dispute-style queries
  - [ ] `p3.t2` Wire orchestrator + citation gate onto the game corpus; staged dispute run (depends: p3.t1)
    - full run completes with audit trace; strip <think> blocks from qwen3 output before gating
  - [ ] End-to-end gate verified text -> extract -> verdict on the REAL extractor path, never a hand-built citation dict
    _Validation: audit trace shows per-citation verdicts from the production path_
  - [ ] Judge-accepted findings independently verified against the repo; unverified endorsements reported as claims, not findings
    _Validation: receipt lists per-finding verification status_
  - [ ] Runs on local ollama at zero API cost; model unloaded at exit
    _Validation: ollama ps empty after run_

### Risks

- Fine-tuned weights go stale - domain facts belong in the corpus layer, not the model
- Judge over-credits without verified citations (measured 6/6 false accepts) - independent verification step is mandatory

## [~] phase-4: Onsite Static RAG Chatbot for GitHub Pages (Tier 1 + Tier 2 WebGPU) (IN PROGRESS)

**Goal:** Zero-server, zero-fabrication rulebook & halakhic theology chatbot embedded directly in the GitHub Pages game site

Tier 1 ships a prebuilt static index (site/data/chat_index.json, built by judaism_llm/build_chat_index.py over all 7 verified game + grounding docs) paired with a pure-ES-module BM25 + deterministic constraint-table retriever (site/chat.js) and dark-emerald UI (site/chat.html), wired into GlyphPress cms:build and verified in CI by src/chat.test.ts. Tier 2 adds optional in-browser WebLLM prose synthesis over Tier-1 retrieved passages on WebGPU devices with silent fallback to Tier 1.

### Deliverables

- [x] **Tier 1 Static RAG Chatbot + CI Verify Gate** -- build_chat_index.py -> site/data/chat_index.json + site/chat.html + site/chat.js wired into scripts/cms.mjs and verified by src/chat.test.ts
  - [x] `p4.t1` Build static chat_index.json across all 7 verified docs + site/chat.html + chat.js wired into cms:build + verify gate
    - 18/18 chat verify-gate tests pass; dist/ ships chat.html + chat.js + data/chat_index.json
    _Files: site/chat.html, site/chat.js, site/chat.d.ts, site/data/chat_index.json, site/index.html, scripts/cms.mjs, src/chat.test.ts_
  - [ ] `p4.t2` Tier 2 progressive enhancement: optional in-browser WebLLM prose synthesis over Tier-1 retrieved passages with silent fallback (depends: p4.t1)
    - WebGPU opt-in toggle synthesizes prose strictly from Tier-1 passages with preserved citations; non-WebGPU browsers silently stay on Tier 1
    _Files: site/chat.html, site/chat.js_
  - [x] Index answers 14+ canonical constraint-table questions (C1-C9, M1-M14, B1.1) plus Hebrew queries & chunk-ID lookups with resolvable citations and 0 missing ChromaDB IDs
    _Validation: npm test (src/chat.test.ts: 18/18 PASS) + outputs/chat_index_build.json (69/69 corpus IDs verified)_
  - [x] Wired into GlyphPress cms:build -> dist/ (chat.html, chat.js, data/chat_index.json) with SHA-256 manifest checksums and Two-Ledger Law validation clean
    _Validation: node scripts/cms.mjs validate && npm run typecheck && npm test && npm run cms:build_

### Risks

- WebLLM q4 weights (~1 GB) are too heavy for mobile/low-VRAM devices — keep strictly opt-in behind detectWebGPU() with Tier 1 default

## Global Risks

- Memory is 98% full on the Hermes side - record rung outcomes in skill notes, not raw memory
- chroma_db is ~530MB - back up to scratch before any mutation

## Conventions

- All quotes verified verbatim by normalized substring match (nikud-stripped, finals-mapped) before reaching any doc
- Constraint tables with source columns, not prose essays
- Receipts follow house style: findings summary first, sections per source, verified absences flagged, receipt last
- TWO-LEDGER LAW: no fiat cash-out vocabulary anywhere in game-facing deliverables


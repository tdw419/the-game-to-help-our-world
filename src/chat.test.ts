import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildGhowSite, REPO_ROOT } from '../scripts/cms.mjs';
import { answerQuestion, createRetriever } from '../site/chat.js';

const INDEX_PATH = path.join(REPO_ROOT, 'site/data/chat_index.json');

async function loadRetriever() {
  const raw = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
  return { raw, retriever: createRetriever(raw) };
}

describe('Tier 1 Onsite Static RAG Chatbot (verify gate)', () => {
  it('ships all 7 verified documents with 0 missing ChromaDB chunk IDs', async () => {
    const { raw } = await loadRetriever();
    expect(raw.tier).toBe('tier1-static-rag');
    expect(raw.corpus.missingIds).toBe(0);
    expect(raw.corpus.citedIdsVerified).toBeGreaterThanOrEqual(60);

    const docIds = raw.documents.map((d: { docId: string }) => d.docId);
    expect(docIds).toContain('tikkun_olam');
    expect(docIds).toContain('punishment_grounding');
    expect(docIds).toContain('mission_grounding');
    expect(docIds).toContain('binding_constraints');
    expect(docIds).toContain('punishments');
    expect(docIds).toContain('missions');
    expect(docIds).toContain('rewards');
  });

  const CONSTRAINT_CASES: Array<{
    q: string;
    expectedConstraint: string;
    expectedCorpusId?: string;
    expectHebrew?: boolean;
  }> = [
    { q: 'What happens if I file a false report?', expectedConstraint: 'C3', expectedCorpusId: 'seg_532', expectHebrew: true },
    { q: 'How does self-reporting affect penalties?', expectedConstraint: 'C1', expectedCorpusId: 'seg_882', expectHebrew: true },
    { q: 'What is the restoration path and apology requirement?', expectedConstraint: 'C2', expectedCorpusId: 'seg_253', expectHebrew: true },
    { q: 'How does the response ladder (nudge, throttle, removal) work?', expectedConstraint: 'C5', expectedCorpusId: 'seg_3623', expectHebrew: true },
    { q: 'How do appeals and steward review work?', expectedConstraint: 'C6', expectedCorpusId: 'seg_6414', expectHebrew: true },
    { q: 'Can fraudulent points be clawed back even if the victim waives it?', expectedConstraint: 'C7', expectedCorpusId: 'seg_3473', expectHebrew: true },
    { q: 'Are reports anonymous and can I see who reported me?', expectedConstraint: 'C9', expectedCorpusId: 'seg_490', expectHebrew: true },
    { q: 'What is the Two-Ledger Law and can points convert to dollars?', expectedConstraint: 'B1.1' },
    { q: 'How are lost items verified in Community Lost and Found?', expectedConstraint: 'M1', expectedCorpusId: 'seg_3465', expectHebrew: true },
    { q: 'Why is there a 20% weekly cap on donations and bail funds?', expectedConstraint: 'M5', expectedCorpusId: 'seg_14503', expectHebrew: true },
    { q: 'How are physical housing hazards and guardrails verified?', expectedConstraint: 'M6', expectedCorpusId: 'seg_532', expectHebrew: true },
    { q: 'Why does interest-free lending earn more points than donating?', expectedConstraint: 'M8', expectedCorpusId: 'seg_7321', expectHebrew: true },
    { q: 'How does the 2-collector 3-distributor mutual-aid fund work and why no recipient photos?', expectedConstraint: 'M9', expectedCorpusId: 'san_00028', expectHebrew: true },
    { q: 'What is the halakhic grounding for animal care and anti-waste repair?', expectedConstraint: 'M13', expectedCorpusId: 'seg_10126', expectHebrew: true },
  ];

  for (const tc of CONSTRAINT_CASES) {
    it(`answers "${tc.q}" -> ${tc.expectedConstraint} with resolvable citations`, async () => {
      const { retriever } = await loadRetriever();
      const res = answerQuestion(retriever, tc.q);

      expect(res.noMatch).toBe(false);
      expect(res.citations.length).toBeGreaterThan(0);
      const ids = res.matchedConstraints.map((c: { id: string }) => c.id);
      expect(ids).toContain(tc.expectedConstraint);
      if (tc.expectedCorpusId) {
        expect(res.corpusIds).toContain(tc.expectedCorpusId);
      }
      if (tc.expectHebrew) {
        expect(res.hebrewQuotes.length).toBeGreaterThan(0);
      }
      // Every hit citation must have displayPath:Lstart(-Lend)
      for (const h of res.hits) {
        expect(h.citation).toMatch(/\.md:L\d+(?:-L\d+)?$/);
      }
    });
  }

  it('supports bilingual Hebrew queries (finals-mapped) and direct ChromaDB chunk-ID lookup', async () => {
    const { retriever } = await loadRetriever();

    const heb = answerQuestion(retriever, 'עדים זוממין');
    expect(heb.noMatch).toBe(false);
    expect(heb.matchedConstraints[0]?.id).toBe('C3');
    expect(heb.corpusIds).toContain('seg_532');

    const byId = answerQuestion(retriever, 'seg_14503');
    expect(byId.noMatch).toBe(false);
    expect(byId.corpusIds).toContain('seg_14503');
    expect(byId.hebrewQuotes.length).toBeGreaterThan(0);
  });

  it('enforces zero-fabrication fallback on out-of-scope queries', async () => {
    const { retriever } = await loadRetriever();
    const res = answerQuestion(retriever, 'zxqvbnm mars orbital telemetry');
    expect(res.noMatch).toBe(true);
    expect(res.hits).toEqual([]);
    expect(res.matchedConstraints).toEqual([]);
  });

  it('handles adjudication regression cases: charity cap -> Usha one-fifth, short "false report?" -> C3 primary', async () => {
    const { retriever } = await loadRetriever();

    const charityCap = answerQuestion(retriever, 'What is the cap on giving money to charity?');
    expect(charityCap.noMatch).toBe(false);
    expect(['M5', 'M8', 'M9']).toContain(charityCap.matchedConstraints[0]?.id);
    expect(charityCap.matchedConstraints[0]?.id).not.toBe('B1.1');
    expect(charityCap.corpusIds.some((id) => id === 'seg_872' || id === 'seg_14503')).toBe(true);
    expect(charityCap.hebrewQuotes.length).toBeGreaterThan(0);

    const shortFalseReport = answerQuestion(retriever, 'false report?');
    expect(shortFalseReport.noMatch).toBe(false);
    expect(shortFalseReport.matchedConstraints[0]?.id).toBe('C3');
    expect(shortFalseReport.corpusIds).toContain('seg_532');
  });

  it('produces identical manifestSha256 across repeated builds when generatedAt is pinned', async () => {
    const out1 = await mkdtemp(path.join(tmpdir(), 'ghow-repro-1-'));
    const out2 = await mkdtemp(path.join(tmpdir(), 'ghow-repro-2-'));
    try {
      const r1 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out1, generatedAt: '2026-12-26T00:00:00.000Z' });
      const r2 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out2, generatedAt: '2026-12-26T00:00:00.000Z' });
      expect(r1.manifestSha256).toBe(r2.manifestSha256);
    } finally {
      await rm(out1, { recursive: true, force: true });
      await rm(out2, { recursive: true, force: true });
    }
  });

  it('ships chat.html, chat.js, and data/chat_index.json in dist/ and manifest.json', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'ghow-chat-dist-'));
    try {
      const report = await buildGhowSite({
        repoRoot: REPO_ROOT,
        outDir,
        generatedAt: '2026-12-26T00:00:00.000Z',
      });
      expect(report.files).toContain('chat.html');
      expect(report.files).toContain('chat.js');
      expect(report.files).toContain('data/chat_index.json');

      const indexHtml = await readFile(path.join(outDir, 'index.html'), 'utf8');
      expect(indexHtml).toContain('href="./chat.html"');

      const manifest = JSON.parse(await readFile(path.join(outDir, 'api/v1/manifest.json'), 'utf8'));
      expect(manifest.files['chat.html'].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.files['chat.js'].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.files['data/chat_index.json'].sha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});

describe('rung003: glyphbot adoption — site/chat.js facade over vendored glyphbot (index.routes + guardIndex)', () => {
  it('site/chat.js no longer hardcodes INTENT_ROUTES and honors custom routes supplied in indexData', async () => {
    // 1. Structural: the duplicated hardcoded table is gone, facade imports the vendored engine.
    const chatSrc = await readFile(path.join(REPO_ROOT, 'site/chat.js'), 'utf8');
    expect(chatSrc).not.toMatch(/const INTENT_ROUTES/);
    expect(chatSrc).toMatch(/vendor\/glyphbot/);

    const mod = (await import('../site/chat.js')) as {
      createRetriever: (raw: unknown) => unknown;
      answerQuestion: (r: unknown, q: string) => { noMatch: boolean; matchedConstraints: Array<{ id: string }> };
    };

    // 2. Non-zero activity BEFORE asserting routing: the real index answers at all.
    const raw = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
    const baseRes = mod.answerQuestion(mod.createRetriever(raw), 'what happens if I file a false report?');
    expect(baseRes.noMatch).toBe(false);

    // 3. DISTINCT-INPUT gate: two retrievers identical except route constraintIds
    //    must route the SAME probe query to DIFFERENT constraints — proving
    //    createRetriever consumes indexData.routes, not a hardcoded table.
    const mkIndex = (ids: string[]) => ({
      ...raw,
      routes: [{ name: 'custom_probe', patterns: ['zz-probe-token-9'], constraintIds: ids, docIds: ['punishments'] }],
    });
    const aRes = mod.answerQuestion(mod.createRetriever(mkIndex(['C5'])), 'zz-probe-token-9');
    const bRes = mod.answerQuestion(mod.createRetriever(mkIndex(['C7'])), 'zz-probe-token-9');
    const aIds = aRes.matchedConstraints.map((c) => c.id);
    const bIds = bRes.matchedConstraints.map((c) => c.id);
    expect(aIds).toContain('C5');
    expect(aIds).not.toContain('C7');
    expect(bIds).toContain('C7');
    expect(bIds).not.toContain('C5');
  });

  it('guardIndex is exported from site/chat.js and rejects malformed bundles fail-closed', async () => {
    const mod = (await import('../site/chat.js')) as { guardIndex?: (raw: unknown) => unknown };
    expect(typeof mod.guardIndex).toBe('function');

    const raw = JSON.parse(await readFile(INDEX_PATH, 'utf8'));
    // Non-zero activity first: the REAL production bundle passes the gate.
    expect(mod.guardIndex!(raw)).toBe(raw);

    // Duplicate constraint ID -> fail-closed with named failure.
    const dup = { ...raw, constraints: [raw.constraints[0], { ...raw.constraints[0] }] };
    expect(() => mod.guardIndex!(dup)).toThrow(/DUPLICATE_ID/);

    // Route pointing at an unknown constraint -> fail-closed with named failure.
    const badRoute = {
      ...raw,
      routes: [{ name: 'broken_route', patterns: ['x'], constraintIds: ['NOPE-404'], docIds: [] }],
    };
    expect(() => mod.guardIndex!(badRoute)).toThrow(/ROUTE_TARGET/);
  });

  it('buildGhowSite vendors the glyphbot ESM modules into dist/vendor/glyphbot/ and the manifest', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'ghow-vendor-dist-'));
    try {
      const report = await buildGhowSite({
        repoRoot: REPO_ROOT,
        outDir,
        generatedAt: '2026-12-26T00:00:00.000Z',
      });

      const vendored = [
        'vendor/glyphbot/index.js',
        'vendor/glyphbot/retriever.js',
        'vendor/glyphbot/normalize.js',
        'vendor/glyphbot/verifiers.js',
        'vendor/glyphbot/harness.js',
        'vendor/glyphbot/browser.js',
        'vendor/glyphbot/types.js',
        'vendor/glyphbot/executors/webllm.js',
      ];
      for (const f of vendored) {
        expect(report.files).toContain(f);
        expect(await readFile(path.join(outDir, f), 'utf8')).toContain('export');
      }

      const manifest = JSON.parse(await readFile(path.join(outDir, 'api/v1/manifest.json'), 'utf8'));
      expect(manifest.files['vendor/glyphbot/index.js'].sha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});

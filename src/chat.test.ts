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

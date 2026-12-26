// Tier 1 Retriever-First Onsite Chatbot Engine for The Game to Help Our World.
// Pure ES module (zero dependencies, zero server, zero fabrication by construction).
// Runs identically in the browser (site/chat.html) and in Vitest (src/chat.test.ts).
//
// Tier 2 progressive enhancement seam: call detectWebGPU() and register an optional
// local prose synthesizer that ONLY summarizes Tier 1's verified retrieved passages.

const FINAL_MAP = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const HEBREW_MARK_RE = /[\u0591-\u05c7\u200e-\u200f\ufeff]/g;
const FINAL_RE = /[ךםןףץ]/g;
const HEBREW_WORD_RE = /^[א-ת]+$/;
const HEBREW_PREFIX_RE = /^(?:ול|וב|וכ|ומ|וה|[ובכלמהש])([א-ת]{2,})$/;

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for',
  'from', 'get', 'has', 'have', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'me', 'my', 'of', 'on', 'or', 'our', 's', 'so', 't', 'that', 'the',
  'their', 'them', 'there', 'they', 'this', 'to', 'us', 'was', 'we', 'what',
  'when', 'where', 'which', 'who', 'why', 'will', 'with', 'you', 'your',
]);

// Deterministic intent routes -> constraint IDs + preferred docIds.
// Ensures high-stakes rulebook/theology queries always anchor on verified rows.
const INTENT_ROUTES = [
  {
    name: 'false_report_zomemim',
    patterns: [/false report/i, /malicious report/i, /zomem/i, /זוממ/, /weaponiz/i, /brigad/i],
    constraintIds: ['C3', 'C9'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'self_report_honesty',
    patterns: [/self[- ]?report/i, /honesty/i, /confess/i, /viduy/i, /וידוי/, /teshuv/i, /תשובה/],
    constraintIds: ['C1', 'C2'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'restoration_apology',
    patterns: [/restor/i, /apolog/i, /make[- ]?good/i, /appeas/i, /שירצה/, /מחילה/, /way back/i],
    constraintIds: ['C2', 'C1'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'proportionality_harm',
    patterns: [/harm score/i, /proport/i, /mida/i, /במדה/],
    constraintIds: ['C4'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'response_ladder',
    patterns: [/response ladder/i, /\bnudge\b/i, /\bthrottle\b/i, /\bremoval\b/i, /tokhach/i, /הוכח תוכיח/],
    constraintIds: ['C5'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'appeals_majority',
    patterns: [/\bappeal/i, /dispute/i, /majority/i, /אחרי רבים/, /steward review/i],
    constraintIds: ['C6', 'C8'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'clawback_stolen',
    patterns: [/claw\s?back/i, /fraudulent points/i, /waive/i, /גזילה/, /lose points/i],
    constraintIds: ['C7'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'anonymous_reporting',
    patterns: [/anonym/i, /who reported/i, /single witness/i, /עד אחד/],
    constraintIds: ['C9', 'C10'],
    docIds: ['punishment_grounding', 'punishments'],
  },
  {
    name: 'usha_cap_donations',
    patterns: [
      /20%/i, /one[- ]?fifth/i, /\busha\b/i, /חומש/, /יבזבז/,
      /\bcap\b.*(?:charit|giv|donat|tzedak|money|monetary)/i,
      /(?:charit|giv|donat|tzedak|monetary).*\bcap\b/i,
      /buy.*leaderboard/i,
    ],
    constraintIds: ['M5', 'M8', 'M9'],
    docIds: ['tikkun_olam', 'mission_grounding'],
  },
  {
    name: 'two_ledger_law',
    patterns: [
      /two[- ]?ledger/i, /cash[- ]?out/i, /convert.*dollar/i, /\bdollar/i,
      /redeem/i, /\bfiat\b/i, /\bp2p\b/i, /transfer/i, /evict/i, /lease tenure/i,
      /real money/i, /points.*money/i, /money.*points/i,
    ],
    constraintIds: ['B1.1', 'B1.4', 'B2.1', 'B3.1'],
    docIds: ['binding_constraints'],
  },
  {
    name: 'lost_property_simanim',
    patterns: [/lost item/i, /lost and found/i, /lost & found/i, /avedah/i, /siman/i, /אבידה/, /אבדה/, /סימנ/],
    constraintIds: ['M1'],
    docIds: ['mission_grounding', 'missions'],
  },
  {
    name: 'hospitality_orchim',
    patterns: [/host.*meal/i, /hospitalit/i, /orchim/i, /אורח/, /welcome.*neighbor/i],
    constraintIds: ['M2'],
    docIds: ['mission_grounding', 'missions'],
  },
  {
    name: 'bikur_cholim_sick',
    patterns: [/bikur/i, /visit.*sick/i, /sick neighbor/i, /homebound/i, /ביקור חול/],
    constraintIds: ['M3', 'M4'],
    docIds: ['mission_grounding', 'tikkun_olam'],
  },
  {
    name: 'lending_gemach',
    patterns: [/\blend/i, /\bloan/i, /gemach/i, /halva/i, /הלוא/, /שטר/],
    constraintIds: ['M8'],
    docIds: ['mission_grounding', 'tikkun_olam'],
  },
  {
    name: 'kuppah_mutual_aid_privacy',
    patterns: [/kuppah/i, /mutual[- ]?aid/i, /charity.*photo/i, /photo.*recipient/i, /beseter/i, /מתן בסתר/, /קופה/, /discreet/i],
    constraintIds: ['M9', 'M3', 'M4'],
    docIds: ['mission_grounding'],
  },
  {
    name: 'maakeh_safety_hazards',
    patterns: [/guardrail/i, /railing/i, /hazard/i, /ladder/i, /ma'?akeh/i, /מעקה/, /shmirat/i],
    constraintIds: ['M6', 'M7'],
    docIds: ['mission_grounding'],
  },
  {
    name: 'prikah_loading_collab',
    patterns: [/load/i, /unload/i, /prikah/i, /teinah/i, /פריקה/, /טעינה/, /heavy groceries/i],
    constraintIds: ['M10'],
    docIds: ['mission_grounding'],
  },
  {
    name: 'peacemaking_shalom',
    patterns: [/mediat/i, /peacemak/i, /shalom/i, /kaf zechut/i, /הבאת שלום/, /כף זכות/, /ona'?at/i],
    constraintIds: ['M12'],
    docIds: ['mission_grounding'],
  },
  {
    name: 'animals_waste_bal_tashchit',
    patterns: [/animal/i, /wildlife/i, /pet/i, /bal tashchit/i, /waste/i, /repair.*tool/i, /בל תשחית/, /צער בעלי/],
    constraintIds: ['M13', 'M14'],
    docIds: ['mission_grounding', 'missions'],
  },
  {
    name: 'tikkun_olam_meaning',
    patterns: [/tikkun olam/i, /תיקון עולם/, /תיקון העולם/, /blessing/i, /gratitude/i],
    constraintIds: [],
    docIds: ['tikkun_olam'],
  },
];

export function normalizeHebrew(str) {
  return String(str || '')
    .replace(HEBREW_MARK_RE, '')
    .replace(FINAL_RE, (ch) => FINAL_MAP[ch] || ch);
}

function stemEnglish(word) {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

export function tokenize(text) {
  const norm = normalizeHebrew(text).toLowerCase();
  const raw = norm.match(/[a-z0-9_.-]+|[א-ת]+/g) || [];
  const out = [];
  for (const tok of raw) {
    if (HEBREW_WORD_RE.test(tok)) {
      out.push(tok);
      const stripped = tok.match(HEBREW_PREFIX_RE);
      if (stripped) out.push(stripped[1]);
    } else {
      const cleaned = tok.replace(/^[.-]+|[.-]+$/g, '');
      if (!cleaned || STOPWORDS.has(cleaned)) continue;
      out.push(cleaned);
      const stemmed = stemEnglish(cleaned);
      if (stemmed !== cleaned) out.push(stemmed);
    }
  }
  return out;
}

function buildBm25(records, textExtractor) {
  const docFreq = new Map();
  const docs = [];
  let totalLen = 0;

  for (const rec of records) {
    const tokens = tokenize(textExtractor(rec));
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) docFreq.set(t, (docFreq.get(t) || 0) + 1);
    docs.push({ rec, tf, len: tokens.length });
    totalLen += tokens.length;
  }

  const N = Math.max(1, docs.length);
  const avgLen = Math.max(1, totalLen / N);
  const idf = new Map();
  for (const [term, df] of docFreq.entries()) {
    idf.set(term, Math.log(1 + (N - df + 0.5) / (df + 0.5)));
  }

  return { docs, idf, avgLen, k1: 1.5, b: 0.75 };
}

function scoreBm25(index, queryTokens) {
  const unique = [...new Set(queryTokens)];
  const scored = [];
  for (const d of index.docs) {
    let score = 0;
    let matchedTerms = 0;
    for (const q of unique) {
      const tf = d.tf.get(q);
      if (!tf) continue;
      matchedTerms += 1;
      const w = index.idf.get(q) || 0;
      score += w * ((tf * (index.k1 + 1)) / (tf + index.k1 * (1 - index.b + index.b * (d.len / index.avgLen))));
    }
    if (score > 0) scored.push({ rec: d.rec, score, matchedTerms });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

export function createRetriever(indexData) {
  const constraints = indexData.constraints || [];
  const chunks = indexData.chunks || [];

  const constraintById = new Map(constraints.map((c) => [c.id.toUpperCase(), c]));
  const constraintIndex = buildBm25(constraints, (c) =>
    [c.id, c.title, c.lineage, c.rule, c.verification || '', c.cap || '', (c.corpusIds || []).join(' ')].join(' '),
  );
  const chunkIndex = buildBm25(chunks, (ch) =>
    [ch.docTitle, ch.heading, ch.text, (ch.corpusIds || []).join(' ')].join(' '),
  );

  return {
    meta: {
      version: indexData.version,
      tier: indexData.tier,
      builtAt: indexData.builtAt,
      corpus: indexData.corpus,
      documents: indexData.documents || [],
      starterQuestions: indexData.starterQuestions || [],
    },
    constraints,
    chunks,
    constraintById,
    constraintIndex,
    chunkIndex,
  };
}

export function formatCitation(item) {
  const span = item.lineStart === item.lineEnd ? `L${item.lineStart}` : `L${item.lineStart}-L${item.lineEnd}`;
  return `${item.displayPath}:${span}`;
}

export function answerQuestion(retriever, rawQuery, options = {}) {
  const topK = options.topK ?? 4;
  const query = String(rawQuery || '').trim();
  if (!query) {
    return {
      mode: 'tier1-static-rag',
      query: '',
      noMatch: true,
      summary: 'Ask a question about game rules, points, Usha caps, punishments, appeals, missions, or halakhic sources.',
      matchedConstraints: [],
      hits: [],
      hebrewQuotes: [],
      corpusIds: [],
      citations: [],
    };
  }

  const queryTokens = tokenize(query);
  const normQuery = normalizeHebrew(query);

  // 1. Direct constraint code lookup (e.g., C2, M8, B1.1, or 1.1)
  const explicitIds = new Set();
  for (const m of query.matchAll(/\b([CM]\d{1,2}|B?\d\.\d)\b/gi)) {
    const raw = m[1].toUpperCase();
    const id = /^\d\.\d$/.test(raw) ? `B${raw}` : raw;
    if (retriever.constraintById.has(id)) explicitIds.add(id);
  }

  // 2. Direct ChromaDB chunk ID lookup (e.g., seg_532, san_00028)
  const explicitCorpusIds = [...query.matchAll(/\b(?:seg|zoh|tan|san|suk|mzu|lm|rsh|sz|ing|inges|mtm|mta|yd)_[0-9]+\b/gi)]
    .map((m) => m[0].toLowerCase());

  // 3. Deterministic intent routing (primary constraint weighted higher than secondary)
  const routedBoosts = new Map();
  for (const cid of explicitIds) routedBoosts.set(cid, 50);
  const preferredDocIds = new Set();
  const matchedRoutes = [];
  for (const route of INTENT_ROUTES) {
    if (route.patterns.some((rx) => rx.test(query) || rx.test(normQuery))) {
      matchedRoutes.push(route.name);
      route.constraintIds.forEach((cid, idx) => {
        const boost = idx === 0 ? 18 : 10;
        routedBoosts.set(cid, Math.max(routedBoosts.get(cid) || 0, boost));
      });
      for (const did of route.docIds) preferredDocIds.add(did);
    }
  }

  // 4. Score constraints
  const hasExplicitOrRoute = explicitIds.size > 0 || explicitCorpusIds.length > 0 || matchedRoutes.length > 0;
  const hasHebrewToken = queryTokens.some((t) => HEBREW_WORD_RE.test(t));
  const uniqueQueryCount = new Set(queryTokens).size;
  const minTermsRequired = (!hasExplicitOrRoute && !hasHebrewToken && uniqueQueryCount >= 3) ? 2 : 1;

  const constraintScores = new Map();
  for (const { rec, score, matchedTerms } of scoreBm25(retriever.constraintIndex, queryTokens)) {
    if (matchedTerms >= minTermsRequired) constraintScores.set(rec.id, score);
  }
  for (const [cid, boost] of routedBoosts.entries()) {
    constraintScores.set(cid, (constraintScores.get(cid) || 0) + boost);
  }
  if (explicitCorpusIds.length > 0) {
    for (const c of retriever.constraints) {
      if ((c.corpusIds || []).some((id) => explicitCorpusIds.includes(id))) {
        constraintScores.set(c.id, (constraintScores.get(c.id) || 0) + 40);
      }
    }
  }

  const matchedConstraints = [...constraintScores.entries()]
    .filter(([, s]) => s >= 2.2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, score]) => ({ ...retriever.constraintById.get(id), score: Number(score.toFixed(2)) }))
    .filter(Boolean);

  // 5. Score document chunks (boost preferred docs, receipts, and corpus ID matches)
  const chunkScoreMap = new Map();
  for (const { rec, score, matchedTerms } of scoreBm25(retriever.chunkIndex, queryTokens)) {
    if (matchedTerms < minTermsRequired) continue;
    let boosted = score;
    if (preferredDocIds.has(rec.docId)) boosted *= 1.45;
    if (rec.kind === 'receipt' || rec.kind === 'constraints') boosted *= 1.15;
    chunkScoreMap.set(rec.id, { rec, score: boosted });
  }
  if (explicitCorpusIds.length > 0) {
    for (const ch of retriever.chunks) {
      if ((ch.corpusIds || []).some((id) => explicitCorpusIds.includes(id))) {
        const prev = chunkScoreMap.get(ch.id)?.score || 0;
        chunkScoreMap.set(ch.id, { rec: ch, score: prev + 40 });
      }
    }
  }
  // Also boost chunks sharing corpusIds with top matched constraint so Hebrew blockquotes surface!
  if (matchedConstraints.length > 0) {
    const topC = matchedConstraints[0];
    const topCIds = new Set(topC.corpusIds || []);
    for (const ch of retriever.chunks) {
      const overlap = (ch.corpusIds || []).filter((id) => topCIds.has(id)).length;
      if (overlap > 0 && ch.hebrewQuotes && ch.hebrewQuotes.length > 0) {
        const prev = chunkScoreMap.get(ch.id)?.score || 0;
        chunkScoreMap.set(ch.id, { rec: ch, score: prev + overlap * 4.5 + (preferredDocIds.has(ch.docId) ? 3 : 0) });
      }
    }
  }

  const hits = [...chunkScoreMap.values()]
    .filter((h) => h.score >= 2.0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((h) => ({
      ...h.rec,
      score: Number(h.score.toFixed(2)),
      citation: formatCitation(h.rec),
    }));

  const noMatch = matchedConstraints.length === 0 && hits.length === 0;
  if (noMatch) {
    return {
      mode: 'tier1-static-rag',
      query,
      noMatch: true,
      matchedRoutes,
      summary: 'No verified passage in the game rulebook or halakhic grounding receipts directly answers that question. Try asking about a specific rule, mission, cap, or punishment (or click a starter question below).',
      matchedConstraints: [],
      hits: [],
      hebrewQuotes: [],
      corpusIds: [],
      citations: [],
    };
  }

  // Collect verified Hebrew quotes and corpus IDs strictly from retrieved chunks/constraints
  const seenQuotes = new Set();
  const hebrewQuotes = [];
  for (const h of hits) {
    for (const q of h.hebrewQuotes || []) {
      if (!seenQuotes.has(q) && hebrewQuotes.length < 3) {
        seenQuotes.add(q);
        hebrewQuotes.push({ text: q, citation: h.citation, docTitle: h.docTitle, corpusIds: h.corpusIds });
      }
    }
  }

  const corpusIdSet = new Set();
  for (const c of matchedConstraints) for (const id of c.corpusIds || []) corpusIdSet.add(id);
  for (const h of hits) for (const id of h.corpusIds || []) corpusIdSet.add(id);

  const citations = [
    ...matchedConstraints.map((c) => `${c.id} (${formatCitation(c)})`),
    ...hits.map((h) => h.citation),
  ];

  // Zero-fabrication deterministic summary built strictly from retrieved constraint/passage text
  let summary;
  if (matchedConstraints.length > 0) {
    const primary = matchedConstraints[0];
    summary = `[${primary.id}] ${primary.title}: ${primary.rule} (Lineage: ${primary.lineage}).`;
  } else {
    const first = hits[0];
    const cleanSnippet = first.text
      .replace(/^#+\s*/gm, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);
    summary = `${first.docTitle} — ${first.heading}: ${cleanSnippet}${first.text.length > 320 ? '…' : ''}`;
  }

  return {
    mode: 'tier1-static-rag',
    query,
    noMatch: false,
    matchedRoutes,
    summary,
    matchedConstraints: matchedConstraints.map((c) => ({ ...c, citation: formatCitation(c) })),
    hits,
    hebrewQuotes,
    corpusIds: [...corpusIdSet].sort(),
    citations: [...new Set(citations)],
  };
}

export function detectWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

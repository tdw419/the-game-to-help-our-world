// Tier-1 retriever: deterministic BM25 over a prebuilt ChatIndexData.
// Ported from the game site's chat.js (2026-12-26); the one structural change
// for reusability: intent routes come from the INDEX DATA (index.routes), not
// hardcoded JS. An invalid route regex throws at createRetriever time —
// fail-closed, never silently skipped.
import { isHebrewWord, normalizeHebrew, tokenize } from "./normalize.js";
export function formatCitation(item) {
    const path = item.displayPath || item.docTitle || "unknown";
    if (typeof item.lineStart !== "number")
        return path;
    const span = item.lineStart === item.lineEnd ? `L${item.lineStart}` : `L${item.lineStart}-L${item.lineEnd}`;
    return `${path}:${span}`;
}
function compileRoutes(routes) {
    const out = [];
    for (const route of routes || []) {
        const patterns = [];
        for (const src of route.patterns) {
            try {
                patterns.push(new RegExp(src, "i"));
            }
            catch (e) {
                throw new Error(`glyphbot: intent route "${route.name}" has invalid regex pattern "${src}": ${e.message}`);
            }
        }
        out.push({ route, patterns });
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
        for (const t of tokens)
            tf.set(t, (tf.get(t) || 0) + 1);
        for (const t of tf.keys())
            docFreq.set(t, (docFreq.get(t) || 0) + 1);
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
            if (!tf)
                continue;
            matchedTerms += 1;
            const w = index.idf.get(q) || 0;
            score += w * ((tf * (index.k1 + 1)) / (tf + index.k1 * (1 - index.b + index.b * (d.len / index.avgLen))));
        }
        if (score > 0)
            scored.push({ rec: d.rec, score, matchedTerms });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored;
}
export function createRetriever(indexData) {
    const constraints = indexData.constraints || [];
    const chunks = indexData.chunks || [];
    const routes = compileRoutes(indexData.routes);
    const constraintById = new Map(constraints.map((c) => [c.id.toUpperCase(), c]));
    const constraintIndex = buildBm25(constraints, (c) => [c.id, c.title, c.lineage, c.rule, c.verification || "", c.cap || "", (c.corpusIds || []).join(" ")].join(" "));
    const chunkIndex = buildBm25(chunks, (ch) => [ch.docTitle, ch.heading, ch.text, (ch.corpusIds || []).join(" ")].join(" "));
    return {
        meta: {
            version: indexData.version,
            tier: indexData.tier,
            builtAt: indexData.builtAt,
            corpus: indexData.corpus,
            documents: indexData.documents || [],
            starterQuestions: indexData.starterQuestions || [],
            bannedTerms: [...(indexData.bannedTerms || [])],
        },
        constraints,
        chunks,
        constraintById,
        constraintIndex,
        chunkIndex,
        routes,
    };
}
const CORPUS_ID_RE = /\b(?:seg|zoh|tan|san|suk|mzu|lm|rsh|sz|ing|inges|mtm|mta|yd)_[0-9]+\b/gi;
export function answerQuestion(retriever, rawQuery, options = {}) {
    const topK = options.topK ?? 4;
    const routes = retriever.routes;
    const query = String(rawQuery || "").trim();
    if (!query) {
        return {
            mode: "tier1-static-rag",
            query: "",
            noMatch: true,
            matchedRoutes: [],
            summary: "Ask a question about the indexed rules, constraints, missions, or sources.",
            matchedConstraints: [],
            hits: [],
            hebrewQuotes: [],
            corpusIds: [],
            citations: [],
        };
    }
    const queryTokens = tokenize(query);
    const normQuery = normalizeHebrew(query);
    // 1. Direct constraint code lookup (C3, M8, B1.1, or bare 1.1)
    const explicitIds = new Set();
    for (const m of query.matchAll(/\b([CM]\d{1,2}|B?\d\.\d)\b/gi)) {
        const raw = m[1].toUpperCase();
        const id = /^\d\.\d$/.test(raw) ? `B${raw}` : raw;
        if (retriever.constraintById.has(id))
            explicitIds.add(id);
    }
    // 2. Direct upstream corpus chunk id lookup (seg_532, san_00028 …)
    const explicitCorpusIds = [...query.matchAll(CORPUS_ID_RE)].map((m) => m[0].toLowerCase());
    // 3. Deterministic intent routing from index data
    const routedBoosts = new Map();
    for (const cid of explicitIds)
        routedBoosts.set(cid, 50);
    const preferredDocIds = new Set();
    const matchedRoutes = [];
    for (const { route, patterns } of routes) {
        if (patterns.some((rx) => rx.test(query) || rx.test(normQuery))) {
            matchedRoutes.push(route.name);
            route.constraintIds.forEach((cid, idx) => {
                const boost = idx === 0 ? 18 : 10;
                routedBoosts.set(cid, Math.max(routedBoosts.get(cid) || 0, boost));
            });
            for (const did of route.docIds)
                preferredDocIds.add(did);
        }
    }
    // 4. Score constraints
    const hasExplicitOrRoute = explicitIds.size > 0 || explicitCorpusIds.length > 0 || matchedRoutes.length > 0;
    const hasHebrewToken = queryTokens.some((t) => isHebrewWord(t));
    const uniqueQueryCount = new Set(queryTokens).size;
    const minTermsRequired = !hasExplicitOrRoute && !hasHebrewToken && uniqueQueryCount >= 3 ? 2 : 1;
    const constraintScores = new Map();
    for (const { rec, score, matchedTerms } of scoreBm25(retriever.constraintIndex, queryTokens)) {
        if (matchedTerms >= minTermsRequired)
            constraintScores.set(rec.id, score);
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
        .map(([id, score]) => {
        const c = retriever.constraintById.get(id);
        return c ? { ...c, score: Number(score.toFixed(2)), citation: formatCitation(c) } : null;
    })
        .filter((x) => x !== null);
    // 5. Score document chunks
    const chunkScoreMap = new Map();
    for (const { rec, score, matchedTerms } of scoreBm25(retriever.chunkIndex, queryTokens)) {
        if (matchedTerms < minTermsRequired)
            continue;
        let boosted = score;
        if (preferredDocIds.has(rec.docId))
            boosted *= 1.45;
        if (rec.kind === "receipt" || rec.kind === "constraints")
            boosted *= 1.15;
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
    // Boost chunks sharing corpusIds with the top constraint so Hebrew blockquotes surface.
    if (matchedConstraints.length > 0) {
        const topCIds = new Set(matchedConstraints[0].corpusIds || []);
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
        .map((h) => ({ ...h.rec, score: Number(h.score.toFixed(2)), citation: formatCitation(h.rec) }));
    if (matchedConstraints.length === 0 && hits.length === 0) {
        return {
            mode: "tier1-static-rag",
            query,
            noMatch: true,
            matchedRoutes,
            summary: "No verified passage in the indexed rulebook or grounding receipts directly answers that question. Try asking about a specific rule, mission, cap, or source.",
            matchedConstraints: [],
            hits: [],
            hebrewQuotes: [],
            corpusIds: [],
            citations: [],
        };
    }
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
    for (const c of matchedConstraints)
        for (const id of c.corpusIds || [])
            corpusIdSet.add(id);
    for (const h of hits)
        for (const id of h.corpusIds || [])
            corpusIdSet.add(id);
    const citations = [
        ...matchedConstraints.map((c) => `${c.id} (${c.citation})`),
        ...hits.map((h) => h.citation),
    ];
    let summary;
    if (matchedConstraints.length > 0) {
        const primary = matchedConstraints[0];
        summary = `[${primary.id}] ${primary.title}: ${primary.rule} (Lineage: ${primary.lineage}).`;
    }
    else {
        const first = hits[0];
        const cleanSnippet = first.text.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim().slice(0, 320);
        summary = `${first.docTitle} — ${first.heading}: ${cleanSnippet}${first.text.length > 320 ? "…" : ""}`;
    }
    return {
        mode: "tier1-static-rag",
        query,
        noMatch: false,
        matchedRoutes,
        summary,
        matchedConstraints,
        hits,
        hebrewQuotes,
        corpusIds: [...corpusIdSet].sort(),
        citations: [...new Set(citations)],
    };
}
export function detectWebGPU() {
    const nav = globalThis.navigator;
    return typeof nav === "object" && nav !== null && "gpu" in nav;
}

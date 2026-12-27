// FROZEN CORE — verification gates. Zero I/O, zero model imports, zero DOM.
// The Verdict contract ({ok, passed, total, failures}) is the only thing the
// executor sees as feedback. Gates judge FORMATTING leniently (bold/markdown
// emphasis stripped before verbatim matching) but SEMANTICS strictly (an
// altered Hebrew word is a real misquote and keeps failing).
import { normalizeHebrew } from "./normalize.js";
export const DEFAULT_BANNED_TERMS = [
    String.raw `\bcash[- ]?out\b`,
    String.raw `\bcashout\b`,
    String.raw `\busd\b`,
    String.raw `\bp2p\b`,
    String.raw `\bpeer[- ]to[- ]peer\b`,
    String.raw `\bsecondary market\b`,
    String.raw `\bredeem\w*\b`,
    String.raw `\bwithdraw\w*\b`,
    String.raw `\bbank transfer\b`,
    String.raw `\bconvert\w* to (?:usd|dollars?|cash|fiat)\b`,
    String.raw `\bfiat\b`,
];
function verdict(passed, total, failures) {
    return { ok: failures.length === 0, passed, total, failures };
}
export function makeVerdict(passed, total, failures) {
    return verdict(passed, total, failures);
}
/** Strip markdown emphasis / bold markers so formatting can't cause a false negative. */
export function stripFormatting(text) {
    return String(text || "")
        .replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/__([^_]+)__/g, "$1");
}
function evidenceCorpus(ev) {
    return normalizeHebrew([
        ...ev.constraints.map((c) => `${c.id} ${c.title} ${c.rule} ${c.lineage}`),
        ...ev.hits.map((h) => `${h.docTitle} ${h.heading} ${h.text}`),
        ...ev.hebrewQuotes.map((q) => q.text),
    ].join("\n"));
}
const CITE_RE = /\[([A-Z]{1,2}\d{1,2}(?:\.\d+)?)\]/g;
/** Quoted spans: “…” / "…" / '…' / ״…״ */
const QUOTE_RE = /[\u201c\u201d"'\u05f4]([^"'\u201c\u201d\u05f4]{2,})[\u201c\u201d"'\u05f4]/g;
const HEBREW_RE = /[\u05d0-\u05ea]/;
const DEFAULT_MIN_EVIDENCE_CHARS = 200;
/**
 * Judge executor prose against the fixed Tier-1 evidence window.
 * Checks: citation validity, verbatim Hebrew quotes, uncited English
 * quotations (>= 4 words), banned-vocabulary drift, minimum-evidence rule.
 */
export function verifyChatAnswer(prose, ev, opts = {}) {
    const failures = [];
    const checks = 5;
    const text = stripFormatting(String(prose || ""));
    const normText = normalizeHebrew(text);
    const corpus = evidenceCorpus(ev);
    // 1. Citations: every [ID] must exist in the evidence window, and prose must
    // cite either a valid constraint [ID] or an exact retrieved passage citation.
    const validConstraintIds = new Set(ev.constraints.map((c) => c.id.toUpperCase()));
    const validPassageCitations = ev.hits
        .map((h) => h.citation)
        .filter((c) => Boolean(c) && c !== "unknown");
    const cited = [...text.matchAll(CITE_RE)].map((m) => m[1].toUpperCase());
    const badCites = cited.filter((id) => !validConstraintIds.has(id));
    const citedPassages = validPassageCitations.filter((cite) => text.includes(cite));
    const totalCitations = cited.length + citedPassages.length;
    if (totalCitations === 0) {
        failures.push("NO_CITATION: prose cites no constraint ([C#]/[M#]/[B#]) or passage. Cite at least one retrieved item.");
    }
    else if (badCites.length > 0) {
        failures.push(`CITATION_OUT_OF_RANGE: cited ${badCites.join(", ")} not present in the retrieved evidence window.`);
    }
    // 2. Quoted Hebrew spans must appear verbatim (normalized) in the evidence.
    const quotes = [...text.matchAll(QUOTE_RE)].map((m) => m[1].trim());
    const hebrewQuotes = quotes.filter((q) => HEBREW_RE.test(q));
    for (const q of hebrewQuotes) {
        if (!corpus.includes(normalizeHebrew(q))) {
            failures.push(`QUOTE_NOT_VERBATIM: quoted Hebrew span "${q.slice(0, 60)}" does not appear verbatim in the retrieved passages.`);
        }
    }
    // 3. Uncited English quotations >= 4 words are a sourced-looking fabrication flag.
    const englishQuotes = quotes.filter((q) => !HEBREW_RE.test(q) && q.split(/\s+/).length >= 4);
    if (englishQuotes.length > 0 && totalCitations === 0) {
        failures.push(`UNCITED_QUOTATION: quoted span "${englishQuotes[0].slice(0, 60)}" (>= 4 words) presented without a citation.`);
    }
    // 4. Banned-vocabulary scan (two-ledger style drift; default list + extras).
    const banned = [...DEFAULT_BANNED_TERMS, ...(opts.bannedTerms || [])];
    for (const src of banned) {
        let rx;
        try {
            rx = new RegExp(src, "i");
        }
        catch {
            failures.push(`BANNED_TERM_CONFIG: invalid banned-term regex "${src}" (caller bug, not executor).`);
            continue;
        }
        const m = rx.exec(text);
        if (m) {
            failures.push(`BANNED_TERM: prose uses banned term "${m[0]}".`);
        }
    }
    // 5. Minimum evidence: long prose must carry at least one citation or verbatim quote.
    const minChars = opts.minEvidenceChars ?? DEFAULT_MIN_EVIDENCE_CHARS;
    if (text.length > minChars && totalCitations === 0 && hebrewQuotes.length === 0) {
        failures.push(`MIN_EVIDENCE: ${text.length}-char prose carries no citation and no verbatim quote.`);
    }
    return makeVerdict(checks - failures.length, checks, failures);
}
const ID_RE = /^[A-Za-z]{1,4}_?[0-9]+(\.[0-9]+)?$/;
/**
 * Structural gate for an incoming index bundle (untrusted until verified):
 * required fields, id formats, line ranges, duplicate ids, banned vocabulary
 * over text fields, route regex compilability.
 */
export function verifyIndexBundle(index, opts = {}) {
    const failures = [];
    const total = 6;
    if (!index || !Array.isArray(index.constraints) || !Array.isArray(index.chunks)) {
        return makeVerdict(0, 1, ["INDEX_SHAPE: constraints[] and chunks[] are required arrays."]);
    }
    const seen = new Set();
    for (const c of index.constraints) {
        if (seen.has(c.id))
            failures.push(`DUPLICATE_ID: constraint "${c.id}" appears more than once.`);
        seen.add(c.id);
        if (!c.title || !c.rule || !c.lineage)
            failures.push(`CONSTRAINT_INCOMPLETE: "${c.id}" missing title/rule/lineage.`);
        if (!ID_RE.test(c.id))
            failures.push(`CONSTRAINT_ID_FORMAT: "${c.id}" does not match the id grammar.`);
    }
    const chunkIds = new Set();
    for (const ch of index.chunks) {
        if (chunkIds.has(ch.id))
            failures.push(`DUPLICATE_ID: chunk "${ch.id}" appears more than once.`);
        chunkIds.add(ch.id);
        if (typeof ch.lineStart !== "number" || typeof ch.lineEnd !== "number" || ch.lineStart > ch.lineEnd) {
            failures.push(`CHUNK_RANGE: "${ch.id}" has invalid line range ${ch.lineStart}..${ch.lineEnd}.`);
        }
        if (!ch.text)
            failures.push(`CHUNK_EMPTY: "${ch.id}" has no text.`);
    }
    for (const ch of index.chunks) {
        if (ch.docId && !index.documents?.some((d) => d.docId === ch.docId)) {
            failures.push(`CHUNK_DOC_UNKNOWN: "${ch.id}" references docId "${ch.docId}" not in documents[].`);
        }
    }
    for (const r of index.routes || []) {
        for (const src of r.patterns) {
            try {
                new RegExp(src, "i");
            }
            catch (e) {
                failures.push(`ROUTE_REGEX: route "${r.name}" pattern "${src}" does not compile: ${e.message}`);
            }
        }
        for (const cid of r.constraintIds) {
            if (!seen.has(cid))
                failures.push(`ROUTE_TARGET: route "${r.name}" routes to unknown constraint "${cid}".`);
        }
    }
    // NOTE: banned terms are an ANSWER gate, not an index gate. The index is the
    // trusted evidence source and legitimately contains rule text that NAMES
    // banned behaviors (e.g. "Points NEVER convert to dollars — no cash-out").
    // Scanning it would reject the game's own two-ledger rules. (Found live:
    // 2026-12-26 production-index run, guardIndex correctly failed closed and
    // exposed the misclassification in the core itself.)
    for (const src of index.bannedTerms || []) {
        try {
            new RegExp(src, "i");
        }
        catch (e) {
            failures.push(`BANNED_TERM_REGEX: index bannedTerms pattern "${src}" does not compile: ${e.message}`);
        }
    }
    if (typeof index.version !== "string" || typeof index.builtAt !== "string") {
        failures.push("INDEX_META: version and builtAt are required strings.");
    }
    return makeVerdict(total - failures.length, total, failures);
}

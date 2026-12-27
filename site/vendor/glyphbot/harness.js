// FROZEN CORE — the harness loop. Wraps ANY executor (fake, WebLLM, ollama,
// template) in attempt -> verdict -> structured feedback -> retry, then fails
// CLOSED to Tier-1 verbatim passages. Zero model imports; the executor is
// injected. Every attempt is journaled into an inspectable EventLog.
import { answerQuestion } from "./retriever.js";
import { verifyChatAnswer, verifyIndexBundle } from "./verifiers.js";
export class EventLog {
    records = [];
    record(event, data) {
        this.records.push({ ts: new Date().toISOString(), event, data });
    }
    toJSONL() {
        return this.records.map((r) => JSON.stringify(r)).join("\n");
    }
}
export function toPassages(answer) {
    return answer.hits.map((h) => ({
        citation: h.citation,
        docTitle: h.docTitle,
        heading: h.heading,
        text: h.text,
        corpusIds: h.corpusIds,
    }));
}
function evidenceWindow(answer) {
    return {
        constraints: answer.matchedConstraints.map((c) => ({ id: c.id, rule: c.rule, title: c.title, lineage: c.lineage })),
        hits: answer.hits,
        hebrewQuotes: answer.hebrewQuotes,
    };
}
/**
 * Run one gated chat turn.
 *  - No evidence (noMatch) -> 'tier1' answer, executor never invoked (nothing
 *    to ground — an LLM with zero evidence can only fabricate).
 *  - Evidence + executor passes verifyChatAnswer -> 'tier2' prose.
 *  - Evidence + executor exhausts attempts -> 'tier1-fallback': the executor
 *    prose is DISCARDED and the deterministic Tier-1 summary is returned, with
 *    every failed attempt in the log.
 */
export async function runChatHarness(retriever, executor, rawQuery, opts = {}) {
    const maxAttempts = opts.maxAttempts ?? 2;
    const log = opts.log ?? new EventLog();
    const answer = answerQuestion(retriever, rawQuery, { topK: opts.topK });
    log.record("tier1_retrieval", {
        query: rawQuery,
        noMatch: answer.noMatch,
        matchedRoutes: answer.matchedRoutes,
        constraints: answer.matchedConstraints.map((c) => c.id),
        hits: answer.hits.map((h) => h.citation),
        corpusIds: answer.corpusIds,
    });
    if (answer.noMatch) {
        return { mode: "tier1", answer, attempts: [], log: log.records };
    }
    const ev = evidenceWindow(answer);
    const passages = toPassages(answer);
    const attempts = [];
    let feedback;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const task = {
            query: rawQuery,
            attempt,
            passages,
            constraints: answer.matchedConstraints,
            hebrewQuotes: answer.hebrewQuotes,
            ...(feedback ? { feedback } : {}),
        };
        let output;
        try {
            output = String(await executor(task));
        }
        catch (e) {
            output = "";
            log.record("executor_error", { attempt, error: String(e?.message || e) });
            feedback = [`EXECUTOR_ERROR: executor threw: ${String(e?.message || e)}`];
            attempts.push({
                attempt,
                ok: false,
                verdict: { ok: false, passed: 0, total: 1, failures: feedback },
            });
            continue;
        }
        log.record("executor_output", { attempt, chars: output.length });
        const mergedBannedTerms = [...(retriever.meta.bannedTerms || []), ...(opts.bannedTerms || [])];
        const v = verifyChatAnswer(output, ev, {
            bannedTerms: mergedBannedTerms,
            minEvidenceChars: opts.minEvidenceChars,
        });
        log.record("verdict", { attempt, ok: v.ok, failures: v.failures, passed: v.passed, total: v.total });
        attempts.push({ attempt, ok: v.ok, verdict: v, output });
        if (v.ok) {
            return { mode: "tier2", answer, text: output, verdict: v, attempts, log: log.records };
        }
        feedback = v.failures;
    }
    log.record("fail_closed", { mode: "tier1-fallback", attempts: attempts.length });
    return { mode: "tier1-fallback", answer, text: answer.summary, attempts, log: log.records };
}
/** Validate an incoming index bundle before creating a retriever from it. */
export function guardIndex(index, opts = {}) {
    const v = verifyIndexBundle(index, opts);
    if (!v.ok) {
        throw new Error(`glyphbot: index bundle rejected by verifyIndexBundle:\n  - ${v.failures.join("\n  - ")}`);
    }
    return index;
}

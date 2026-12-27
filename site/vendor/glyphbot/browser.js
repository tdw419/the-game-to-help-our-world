// Browser harness mirror: zero-DOM convenience wrapper that wires an index
// bundle (from URL or object) through guardIndex -> createRetriever ->
// deterministic Tier-1 answers + optional WebGPU/WebLLM Tier-2 via the frozen
// `runChatHarness` loop.
import { EventLog, guardIndex, runChatHarness } from "./harness.js";
import { answerQuestion, createRetriever, detectWebGPU } from "./retriever.js";
import { createWebLLMExecutor, } from "./executors/webllm.js";
async function resolveIndexData(opts) {
    if (opts.indexData)
        return opts.indexData;
    if (!opts.indexUrl) {
        throw new Error("glyphbot: createBrowserHarness requires either `indexData` or `indexUrl`.");
    }
    const fetchFn = opts.fetchImpl ?? globalThis.fetch;
    if (typeof fetchFn !== "function") {
        throw new Error("glyphbot: no fetch implementation available to load indexUrl.");
    }
    const resp = await fetchFn(opts.indexUrl);
    if (!resp.ok) {
        throw new Error(`glyphbot: failed to fetch index from "${opts.indexUrl}" (HTTP ${resp.status}).`);
    }
    return (await resp.json());
}
/**
 * Create a browser-ready harness session.
 * - Always validates the index bundle via `guardIndex()` (fail-closed).
 * - Tier 1 (`askTier1` or `ask(..., { preferTier2: false })`) is instant and zero-fabrication.
 * - Tier 2 (`ask(..., { preferTier2: true })`) routes every executor output through the
 *   frozen `runChatHarness` gate loop and falls back cleanly to Tier 1 on any error or
 *   verification failure.
 */
export async function createBrowserHarness(opts) {
    const raw = await resolveIndexData(opts);
    const verifiedIndex = guardIndex(raw);
    const retriever = createRetriever(verifiedIndex);
    const log = opts.log ?? new EventLog();
    const webgpuAvailable = detectWebGPU();
    let webllmExec = null;
    let activeExecutor = opts.executor ?? null;
    if (!activeExecutor && opts.webllm) {
        webllmExec = createWebLLMExecutor(opts.webllm);
        activeExecutor = webllmExec;
    }
    const defaultTopK = opts.topK ?? 4;
    const defaultMaxAttempts = opts.maxAttempts ?? 2;
    return {
        retriever,
        webgpuAvailable,
        hasTier2: activeExecutor !== null,
        getTier2Status() {
            if (webllmExec)
                return webllmExec.getStatus();
            return activeExecutor ? "external" : "disabled";
        },
        askTier1(query, askOpts) {
            const answer = answerQuestion(retriever, query, { topK: askOpts?.topK ?? defaultTopK });
            log.record("tier1_retrieval", {
                query,
                noMatch: answer.noMatch,
                matchedRoutes: answer.matchedRoutes,
                constraints: answer.matchedConstraints.map((c) => c.id),
                hits: answer.hits.map((h) => h.citation),
                corpusIds: answer.corpusIds,
            });
            return answer;
        },
        async ask(query, askOpts = {}) {
            const preferTier2 = askOpts.preferTier2 ?? activeExecutor !== null;
            const topK = askOpts.topK ?? defaultTopK;
            if (!preferTier2 || !activeExecutor) {
                const answer = answerQuestion(retriever, query, { topK });
                log.record("tier1_retrieval", {
                    query,
                    noMatch: answer.noMatch,
                    matchedRoutes: answer.matchedRoutes,
                    constraints: answer.matchedConstraints.map((c) => c.id),
                    hits: answer.hits.map((h) => h.citation),
                    corpusIds: answer.corpusIds,
                });
                return {
                    mode: "tier1",
                    answer,
                    text: answer.summary,
                    attempts: [],
                    log: log.records,
                };
            }
            return runChatHarness(retriever, activeExecutor, query, {
                maxAttempts: askOpts.maxAttempts ?? defaultMaxAttempts,
                topK,
                bannedTerms: opts.bannedTerms,
                log,
            });
        },
        async warmupTier2() {
            if (!webllmExec)
                return activeExecutor !== null;
            try {
                await webllmExec.warmup();
                return true;
            }
            catch (err) {
                log.record("tier2_warmup_failed", {
                    modelId: webllmExec.modelId,
                    error: String(err?.message || err),
                });
                return false;
            }
        },
        getLog() {
            return log;
        },
        async dispose() {
            if (webllmExec) {
                await webllmExec.dispose();
            }
        },
    };
}

// Tier-2 WebLLM browser adapter (untrusted executor — every output is gated by
// the frozen core in harness.ts + verifiers.ts).
//
// Zero runtime dependencies: structurally typed against @mlc-ai/web-llm's
// MLCEngineInterface so callers can inject either a pre-created engine, a lazy
// module loader (e.g. `() => import("@mlc-ai/web-llm")` or an ESM CDN import),
// or a mock engine in Node tests.
import { detectWebGPU } from "../retriever.js";
export const RECOMMENDED_WEBLLM_MODELS = {
    /** Small multilingual model (strong English + Hebrew, fast WebGPU load). */
    qwen25_1_5b: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    /** Lightweight English-first model for constrained GPUs. */
    llama32_1b: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    /** Higher quality 3B model for desktop WebGPU. */
    llama32_3b: "Llama-3.2-3B-Instruct-q4f16_1-MLC",
    /** Compact Gemma 2B alternative. */
    gemma2_2b: "gemma-2-2b-it-q4f16_1-MLC",
};
export const DEFAULT_WEBLLM_MODEL = RECOMMENDED_WEBLLM_MODELS.qwen25_1_5b;
export class WebGPUUnavailableError extends Error {
    constructor(message = "WebGPU is not available in this environment; Tier-2 WebLLM cannot run.") {
        super(message);
        this.name = "WebGPUUnavailableError";
    }
}
export class WebLLMTimeoutError extends Error {
    constructor(timeoutMs) {
        super(`WebLLM generation timed out after ${timeoutMs}ms.`);
        this.name = "WebLLMTimeoutError";
    }
}
const HEBREW_NIKUD_RE = /[\u0591-\u05c7\u200e-\u200f\ufeff]/g;
/**
 * Strip Hebrew nikud/cantillation marks while preserving standard final letters
 * (ך/ם/ן/ף/ץ). Presenting clean nikud-stripped passages prevents small models
 * from hallucinating vowel points when quoting Hebrew evidence verbatim.
 */
export function stripHebrewNikud(text) {
    return String(text || "").replace(HEBREW_NIKUD_RE, "");
}
function truncateClean(text, maxChars) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (clean.length <= maxChars)
        return clean;
    return clean.slice(0, Math.max(0, maxChars - 1)).trimEnd() + "…";
}
/**
 * Build deterministic OpenAI-compatible chat messages from a ChatExecutorTask.
 * Pure function — no I/O, no model calls. Injects `task.feedback` verbatim on
 * retries (attempt > 1) so the model sees every gate failure from the prior turn.
 */
export function buildWebLLMMessages(task, opts = {}) {
    const maxPassageChars = opts.maxPassageChars ?? 650;
    const hasConstraints = task.constraints.length > 0;
    const citationInstruction = hasConstraints
        ? "Cite at least one retrieved constraint ID in square brackets (for example [C3], [M5], or [B1.1]). NEVER invent or cite an ID that is not listed in CONSTRAINTS."
        : "No constraint rows were retrieved; cite at least one exact passage citation string copied verbatim from PASSAGES (for example `docs/file.md:L10-L24`). NEVER invent bracketed IDs like [C1].";
    const systemLines = [
        "You are a strictly grounded rulebook assistant. Answer ONLY from the VERIFIED EVIDENCE provided by the user.",
        "RULES (all are enforced automatically by a verification gate):",
        `1. ${citationInstruction}`,
        "2. Do not invent numbers, penalties, point values, caps, or rules that are not in the VERIFIED EVIDENCE.",
        "3. If you quote Hebrew, copy a span VERBATIM from VERIFIED HEBREW QUOTES or PASSAGES — never alter words and never add vowel marks (nikud).",
        "4. Do not wrap multi-word English quotations without a citation.",
        "5. Never use banned financial conversion vocabulary (such as cash-out, fiat, redeem, withdraw, USD, P2P, or secondary market) — describe points strictly as non-monetary status.",
        "6. Keep the answer clear and concise (2 to 4 sentences).",
    ];
    if (opts.systemPromptExtra) {
        systemLines.push(opts.systemPromptExtra.trim());
    }
    const userSections = [`QUESTION:\n${task.query}`];
    if (hasConstraints) {
        const rows = task.constraints.map((c) => {
            const corpus = c.corpusIds && c.corpusIds.length > 0 ? ` | corpus: ${c.corpusIds.join(", ")}` : "";
            return `- [${c.id}] ${c.title}: ${stripHebrewNikud(c.rule)} (Lineage: ${stripHebrewNikud(c.lineage)}; source: ${c.citation}${corpus})`;
        });
        userSections.push(`CONSTRAINTS:\n${rows.join("\n")}`);
    }
    if (task.hebrewQuotes.length > 0) {
        const quotes = task.hebrewQuotes.map((q) => `- "${stripHebrewNikud(q.text)}" (${q.citation})`);
        userSections.push(`VERIFIED HEBREW QUOTES (quote verbatim only):\n${quotes.join("\n")}`);
    }
    if (task.passages.length > 0) {
        const passages = task.passages.map((p) => `- (${p.citation}) ${p.docTitle} — ${p.heading}: ${truncateClean(stripHebrewNikud(p.text), maxPassageChars)}`);
        userSections.push(`PASSAGES:\n${passages.join("\n")}`);
    }
    if (task.feedback && task.feedback.length > 0) {
        const items = task.feedback.map((f) => `- ${f}`).join("\n");
        userSections.push(`ATTEMPT ${task.attempt} — PREVIOUS ATTEMPT FAILED VERIFICATION. FIX EVERY ISSUE BELOW BEFORE ANSWERING:\n${items}`);
    }
    return [
        { role: "system", content: systemLines.join("\n") },
        { role: "user", content: userSections.join("\n\n") },
    ];
}
function withTimeout(promise, timeoutMs) {
    if (!timeoutMs || timeoutMs <= 0)
        return promise;
    const timers = globalThis;
    if (typeof timers.setTimeout !== "function")
        return promise;
    return new Promise((resolve, reject) => {
        const handle = timers.setTimeout(() => {
            reject(new WebLLMTimeoutError(timeoutMs));
        }, timeoutMs);
        promise.then((val) => {
            timers.clearTimeout?.(handle);
            resolve(val);
        }, (err) => {
            timers.clearTimeout?.(handle);
            reject(err);
        });
    });
}
/**
 * Create a Tier-2 WebLLM ChatExecutor compatible with `runChatHarness()`.
 *
 * Trust boundary: this adapter is UNTRUSTED. Its return value is always judged
 * by the frozen core (`verifyChatAnswer`), retried with structured feedback,
 * and discarded on failure in favor of Tier-1 deterministic passages.
 */
export function createWebLLMExecutor(opts) {
    if (!opts.engine && !opts.loadWebLLM) {
        throw new Error("glyphbot: createWebLLMExecutor requires either `engine` or `loadWebLLM`.");
    }
    const modelId = opts.modelId ?? DEFAULT_WEBLLM_MODEL;
    const temperature = opts.temperature ?? 0.1;
    const topP = opts.topP ?? 0.9;
    const maxTokens = opts.maxTokens ?? 320;
    const timeoutMs = opts.timeoutMs ?? 30_000;
    let engine = opts.engine ?? null;
    let initPromise = null;
    let status = engine ? "ready" : "idle";
    async function ensureEngine() {
        if (status === "disposed") {
            throw new Error("glyphbot: WebLLM executor has been disposed.");
        }
        if (engine)
            return engine;
        if (initPromise)
            return initPromise;
        if (!opts.skipWebGPUCheck && !detectWebGPU()) {
            status = "error";
            throw new WebGPUUnavailableError();
        }
        status = "loading";
        initPromise = (async () => {
            try {
                const mod = await opts.loadWebLLM();
                if (!mod || typeof mod.CreateMLCEngine !== "function") {
                    throw new Error("glyphbot: loadWebLLM did not return a module with CreateMLCEngine().");
                }
                const created = await mod.CreateMLCEngine(modelId, {
                    ...(opts.onProgress ? { initProgressCallback: opts.onProgress } : {}),
                });
                engine = created;
                status = "ready";
                return created;
            }
            catch (err) {
                status = "error";
                initPromise = null;
                throw err;
            }
        })();
        return initPromise;
    }
    const executorFn = (async (task) => {
        const activeEngine = await ensureEngine();
        const messages = buildWebLLMMessages(task, {
            maxPassageChars: opts.maxPassageChars,
            systemPromptExtra: opts.systemPromptExtra,
        });
        const response = await withTimeout(activeEngine.chat.completions.create({
            messages,
            temperature,
            top_p: topP,
            max_tokens: maxTokens,
        }), timeoutMs);
        const raw = response?.choices?.[0]?.message?.content;
        return typeof raw === "string" ? raw.trim() : "";
    });
    Object.defineProperty(executorFn, "modelId", {
        value: modelId,
        enumerable: true,
        writable: false,
    });
    executorFn.getStatus = () => status;
    executorFn.warmup = () => ensureEngine();
    executorFn.dispose = async () => {
        const current = engine;
        engine = null;
        initPromise = null;
        status = "disposed";
        if (current && typeof current.unload === "function") {
            await current.unload();
        }
    };
    return executorFn;
}

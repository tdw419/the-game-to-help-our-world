// glyphbot public API.
// Frozen core: verifiers.ts + harness.ts (deterministic, no I/O, no models).
// Tier-2 surface: any ChatExecutor injected by the caller.
// Data: a ChatIndexData bundle produced upstream (gate-verified via guardIndex).
export * from "./types.js";
export { normalizeHebrew, tokenize } from "./normalize.js";
export { createRetriever, answerQuestion, formatCitation, detectWebGPU } from "./retriever.js";
export { verifyChatAnswer, verifyIndexBundle, makeVerdict, stripFormatting, DEFAULT_BANNED_TERMS, } from "./verifiers.js";
export { runChatHarness, guardIndex, EventLog, toPassages } from "./harness.js";
export { createWebLLMExecutor, buildWebLLMMessages, stripHebrewNikud, RECOMMENDED_WEBLLM_MODELS, DEFAULT_WEBLLM_MODEL, WebGPUUnavailableError, WebLLMTimeoutError, } from "./executors/webllm.js";
export { createBrowserHarness, } from "./browser.js";

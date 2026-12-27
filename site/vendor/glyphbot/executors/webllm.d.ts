import type { ChatExecutor, ChatExecutorTask } from "../types.js";
export declare const RECOMMENDED_WEBLLM_MODELS: {
    /** Small multilingual model (strong English + Hebrew, fast WebGPU load). */
    readonly qwen25_1_5b: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
    /** Lightweight English-first model for constrained GPUs. */
    readonly llama32_1b: "Llama-3.2-1B-Instruct-q4f16_1-MLC";
    /** Higher quality 3B model for desktop WebGPU. */
    readonly llama32_3b: "Llama-3.2-3B-Instruct-q4f16_1-MLC";
    /** Compact Gemma 2B alternative. */
    readonly gemma2_2b: "gemma-2-2b-it-q4f16_1-MLC";
};
export declare const DEFAULT_WEBLLM_MODEL: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export interface WebLLMChatMessage {
    role: "system" | "user" | "assistant";
    content: string;
}
export interface WebLLMCompletionParams {
    messages: WebLLMChatMessage[];
    temperature?: number;
    top_p?: number;
    max_tokens?: number;
}
export interface WebLLMCompletionResponse {
    choices?: Array<{
        message?: {
            content?: string | null;
        } | null;
        finish_reason?: string | null;
    }>;
}
/** Structural subset of @mlc-ai/web-llm's MLCEngineInterface. */
export interface WebLLMEngineLike {
    chat: {
        completions: {
            create(params: WebLLMCompletionParams): Promise<WebLLMCompletionResponse>;
        };
    };
    unload?: () => Promise<void> | void;
}
export interface WebLLMInitProgress {
    progress: number;
    text: string;
    timeElapsed?: number;
}
/** Structural subset of the @mlc-ai/web-llm module namespace. */
export interface WebLLMModuleLike {
    CreateMLCEngine: (modelId: string, init?: {
        initProgressCallback?: (report: WebLLMInitProgress) => void;
    }) => Promise<WebLLMEngineLike>;
}
export declare class WebGPUUnavailableError extends Error {
    constructor(message?: string);
}
export declare class WebLLMTimeoutError extends Error {
    constructor(timeoutMs: number);
}
export interface BuildWebLLMPromptOptions {
    /** Maximum characters per retrieved passage included in the prompt (default 650). */
    maxPassageChars?: number;
    /** Optional extra domain instruction appended to the system prompt. */
    systemPromptExtra?: string;
}
export type WebLLMExecutorStatus = "idle" | "loading" | "ready" | "error" | "disposed";
export interface CreateWebLLMExecutorOptions extends BuildWebLLMPromptOptions {
    /** Pre-created WebLLM engine (or mock engine in tests). Skips lazy loader & WebGPU check. */
    engine?: WebLLMEngineLike;
    /** MLC model id when lazily loading via loadWebLLM (default: Qwen2.5-1.5B-Instruct-q4f16_1-MLC). */
    modelId?: string;
    /** Lazy module loader returning `{ CreateMLCEngine }`, e.g. `() => import("@mlc-ai/web-llm")`. */
    loadWebLLM?: () => Promise<WebLLMModuleLike>;
    /** Progress callback fired during model download / shader compilation. */
    onProgress?: (report: WebLLMInitProgress) => void;
    /** Sampling temperature (default 0.1 for grounded factual summaries). */
    temperature?: number;
    /** Nucleus sampling top_p (default 0.9). */
    topP?: number;
    /** Maximum completion tokens (default 320). */
    maxTokens?: number;
    /** Per-attempt timeout in milliseconds (default 30_000; 0 disables timeout). */
    timeoutMs?: number;
    /** Skip navigator.gpu check when using loadWebLLM in non-browser tests. */
    skipWebGPUCheck?: boolean;
}
export interface WebLLMChatExecutor extends ChatExecutor {
    readonly modelId: string;
    getStatus(): WebLLMExecutorStatus;
    warmup(): Promise<WebLLMEngineLike>;
    dispose(): Promise<void>;
}
/**
 * Strip Hebrew nikud/cantillation marks while preserving standard final letters
 * (ך/ם/ן/ף/ץ). Presenting clean nikud-stripped passages prevents small models
 * from hallucinating vowel points when quoting Hebrew evidence verbatim.
 */
export declare function stripHebrewNikud(text: string): string;
/**
 * Build deterministic OpenAI-compatible chat messages from a ChatExecutorTask.
 * Pure function — no I/O, no model calls. Injects `task.feedback` verbatim on
 * retries (attempt > 1) so the model sees every gate failure from the prior turn.
 */
export declare function buildWebLLMMessages(task: ChatExecutorTask, opts?: BuildWebLLMPromptOptions): WebLLMChatMessage[];
/**
 * Create a Tier-2 WebLLM ChatExecutor compatible with `runChatHarness()`.
 *
 * Trust boundary: this adapter is UNTRUSTED. Its return value is always judged
 * by the frozen core (`verifyChatAnswer`), retried with structured feedback,
 * and discarded on failure in favor of Tier-1 deterministic passages.
 */
export declare function createWebLLMExecutor(opts: CreateWebLLMExecutorOptions): WebLLMChatExecutor;

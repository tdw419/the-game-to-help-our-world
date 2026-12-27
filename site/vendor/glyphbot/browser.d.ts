import { EventLog } from "./harness.js";
import { type Retriever } from "./retriever.js";
import { type CreateWebLLMExecutorOptions, type WebLLMExecutorStatus } from "./executors/webllm.js";
import type { ChatAnswer, ChatExecutor, ChatIndexData, HarnessResult } from "./types.js";
export interface FetchResponseLike {
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
}
export type FetchLike = (url: string) => Promise<FetchResponseLike>;
export interface CreateBrowserHarnessOptions {
    /** Pre-loaded index bundle (validated via guardIndex). Mutually exclusive with indexUrl. */
    indexData?: ChatIndexData;
    /** URL of a prebuilt chat_index.json bundle (fetched + validated via guardIndex). */
    indexUrl?: string;
    /** Injectable fetch implementation (defaults to globalThis.fetch). */
    fetchImpl?: FetchLike;
    /** Optional WebLLM configuration for progressive Tier-2 prose synthesis. */
    webllm?: CreateWebLLMExecutorOptions;
    /** Optional custom Tier-2 ChatExecutor (takes precedence over `webllm` if both are set). */
    executor?: ChatExecutor;
    /** Default max verification retries for Tier-2 turns (default 2). */
    maxAttempts?: number;
    /** Default topK chunks retrieved per query (default 4). */
    topK?: number;
    /** Extra banned-term regex patterns merged on top of index.bannedTerms. */
    bannedTerms?: string[];
    /** Optional shared EventLog instance. */
    log?: EventLog;
}
export interface BrowserAskOptions {
    /** When true and a Tier-2 executor is configured, runs gated Tier-2 (fail-closed to Tier-1). */
    preferTier2?: boolean;
    maxAttempts?: number;
    topK?: number;
}
export interface BrowserChatHarness {
    readonly retriever: Retriever;
    readonly webgpuAvailable: boolean;
    readonly hasTier2: boolean;
    getTier2Status(): WebLLMExecutorStatus | "external" | "disabled";
    askTier1(query: string, opts?: {
        topK?: number;
    }): ChatAnswer;
    ask(query: string, opts?: BrowserAskOptions): Promise<HarnessResult>;
    warmupTier2(): Promise<boolean>;
    getLog(): EventLog;
    dispose(): Promise<void>;
}
/**
 * Create a browser-ready harness session.
 * - Always validates the index bundle via `guardIndex()` (fail-closed).
 * - Tier 1 (`askTier1` or `ask(..., { preferTier2: false })`) is instant and zero-fabrication.
 * - Tier 2 (`ask(..., { preferTier2: true })`) routes every executor output through the
 *   frozen `runChatHarness` gate loop and falls back cleanly to Tier 1 on any error or
 *   verification failure.
 */
export declare function createBrowserHarness(opts: CreateBrowserHarnessOptions): Promise<BrowserChatHarness>;

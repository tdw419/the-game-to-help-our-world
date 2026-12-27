import type { Retriever } from "./retriever.js";
import type { ChatAnswer, ChatExecutor, ChatIndexData, EventRecord, HarnessResult, RetrievedPassage } from "./types.js";
export declare class EventLog {
    records: EventRecord[];
    record(event: string, data: Record<string, unknown>): void;
    toJSONL(): string;
}
export declare function toPassages(answer: ChatAnswer): RetrievedPassage[];
export interface RunChatHarnessOptions {
    maxAttempts?: number;
    topK?: number;
    bannedTerms?: string[];
    minEvidenceChars?: number;
    log?: EventLog;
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
export declare function runChatHarness(retriever: Retriever, executor: ChatExecutor, rawQuery: string, opts?: RunChatHarnessOptions): Promise<HarnessResult>;
/** Validate an incoming index bundle before creating a retriever from it. */
export declare function guardIndex(index: ChatIndexData, opts?: {
    bannedTerms?: string[];
}): ChatIndexData;

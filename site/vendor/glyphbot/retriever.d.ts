import type { ChatAnswer, ChatChunk, ChatConstraint, ChatIndexData, IntentRoute } from "./types.js";
export interface Retriever {
    meta: {
        version: string;
        tier: string;
        builtAt: string;
        corpus?: string;
        documents: ChatIndexData["documents"];
        starterQuestions: string[];
        bannedTerms: string[];
    };
    constraints: ChatConstraint[];
    chunks: ChatChunk[];
    constraintById: Map<string, ChatConstraint>;
    constraintIndex: Bm25Index<ChatConstraint>;
    chunkIndex: Bm25Index<ChatChunk>;
    routes: {
        route: IntentRoute;
        patterns: RegExp[];
    }[];
}
interface Bm25Doc<T> {
    rec: T;
    tf: Map<string, number>;
    len: number;
}
interface Bm25Index<T> {
    docs: Bm25Doc<T>[];
    idf: Map<string, number>;
    avgLen: number;
    k1: number;
    b: number;
}
export declare function formatCitation(item: {
    displayPath?: string;
    docTitle?: string;
    lineStart?: number;
    lineEnd?: number;
}): string;
export declare function createRetriever(indexData: ChatIndexData): Retriever;
export declare function answerQuestion(retriever: Retriever, rawQuery: string, options?: {
    topK?: number;
}): ChatAnswer;
export declare function detectWebGPU(): boolean;
export {};

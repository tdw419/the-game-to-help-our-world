export interface ChatIndexDocument {
    docId: string;
    title: string;
    path: string;
}
export interface ChatChunk {
    id: string;
    docId: string;
    docTitle: string;
    heading: string;
    text: string;
    lineStart: number;
    lineEnd: number;
    kind?: string;
    /** displayPath falls back to docTitle when absent */
    displayPath?: string;
    /** verbatim-verified chunk ids from the upstream citation corpus (seg_532 …) */
    corpusIds?: string[];
    /** Hebrew blockquotes already verified verbatim upstream */
    hebrewQuotes?: string[];
}
export interface ChatConstraint {
    id: string;
    table?: string;
    title: string;
    lineage: string;
    rule: string;
    verification?: string;
    cap?: string;
    corpusIds?: string[];
    displayPath?: string;
    lineStart?: number;
    lineEnd?: number;
}
/** Deterministic intent route. Patterns are regex SOURCES (stringified in JSON). */
export interface IntentRoute {
    name: string;
    patterns: string[];
    constraintIds: string[];
    docIds: string[];
}
export interface ChatIndexData {
    version: string;
    tier: string;
    builtAt: string;
    corpus?: string;
    documents: ChatIndexDocument[];
    starterQuestions?: string[];
    constraints: ChatConstraint[];
    chunks: ChatChunk[];
    routes?: IntentRoute[];
    /** extra banned-vocabulary regex sources beyond the built-in two-ledger list */
    bannedTerms?: string[];
}
export interface RetrievedHit extends ChatChunk {
    score: number;
    citation: string;
}
export interface MatchedConstraint extends ChatConstraint {
    score: number;
    citation: string;
}
export interface HebrewQuote {
    text: string;
    citation: string;
    docTitle: string;
    corpusIds?: string[];
}
export interface ChatAnswer {
    mode: "tier1-static-rag";
    query: string;
    noMatch: boolean;
    matchedRoutes: string[];
    summary: string;
    matchedConstraints: MatchedConstraint[];
    hits: RetrievedHit[];
    hebrewQuotes: HebrewQuote[];
    corpusIds: string[];
    citations: string[];
}
export interface Verdict {
    ok: boolean;
    passed: number;
    total: number;
    /** structured, executor-consumable feedback strings */
    failures: string[];
}
export interface RetrievedPassage {
    citation: string;
    docTitle: string;
    heading: string;
    text: string;
    corpusIds?: string[];
}
export interface ChatExecutorTask {
    query: string;
    attempt: number;
    /** fixed evidence window: the ONLY material the prose may draw on */
    passages: RetrievedPassage[];
    constraints: MatchedConstraint[];
    hebrewQuotes: HebrewQuote[];
    /** structured failures from the previous attempt — inject verbatim */
    feedback?: string[];
}
export type ChatExecutor = (task: ChatExecutorTask) => Promise<string> | string;
export interface EventRecord {
    ts: string;
    event: string;
    data: Record<string, unknown>;
}
export interface HarnessAttempt {
    attempt: number;
    ok: boolean;
    verdict: Verdict;
    output?: string;
}
export interface HarnessResult {
    mode: "tier1" | "tier2" | "tier1-fallback";
    /** tier1-fallback / tier1: the deterministic answer summary */
    answer: ChatAnswer;
    /** tier2: the verified executor prose */
    text?: string;
    verdict?: Verdict;
    attempts: HarnessAttempt[];
    log: EventRecord[];
}

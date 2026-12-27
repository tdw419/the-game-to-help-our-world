import type { ChatIndexData, Verdict } from "./types.js";
export declare const DEFAULT_BANNED_TERMS: string[];
export declare function makeVerdict(passed: number, total: number, failures: string[]): Verdict;
/** Strip markdown emphasis / bold markers so formatting can't cause a false negative. */
export declare function stripFormatting(text: string): string;
export interface EvidenceWindow {
    constraints: {
        id: string;
        rule: string;
        title: string;
        lineage: string;
    }[];
    hits: {
        citation: string;
        docTitle: string;
        heading: string;
        text: string;
        corpusIds?: string[];
    }[];
    hebrewQuotes: {
        text: string;
        citation: string;
    }[];
}
/**
 * Judge executor prose against the fixed Tier-1 evidence window.
 * Checks: citation validity, verbatim Hebrew quotes, uncited English
 * quotations (>= 4 words), banned-vocabulary drift, minimum-evidence rule.
 */
export declare function verifyChatAnswer(prose: string, ev: EvidenceWindow, opts?: {
    bannedTerms?: string[];
    minEvidenceChars?: number;
}): Verdict;
/**
 * Structural gate for an incoming index bundle (untrusted until verified):
 * required fields, id formats, line ranges, duplicate ids, banned vocabulary
 * over text fields, route regex compilability.
 */
export declare function verifyIndexBundle(index: ChatIndexData, opts?: {
    bannedTerms?: string[];
}): Verdict;

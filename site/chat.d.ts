export interface ChatConstraint {
  id: string;
  table: string;
  title: string;
  lineage: string;
  rule: string;
  points?: string;
  verification?: string;
  cap?: string;
  corpusIds: string[];
  docId: string;
  docTitle: string;
  displayPath: string;
  lineStart: number;
  lineEnd: number;
  section?: string;
  score?: number;
  citation?: string;
}

export interface ChatChunk {
  id: string;
  docId: string;
  docTitle: string;
  displayPath: string;
  kind: string;
  heading: string;
  lineStart: number;
  lineEnd: number;
  text: string;
  hebrewQuotes: string[];
  corpusIds: string[];
  score?: number;
  citation?: string;
}

export interface ChatIndexData {
  version: string;
  tier: string;
  builtAt: string;
  corpus: {
    name: string;
    totalChunks: number;
    citedIdsVerified: number;
    missingIds: number;
  };
  documents: Array<{
    docId: string;
    title: string;
    shortTitle: string;
    displayPath: string;
    kind: string;
    lines: number;
    chunks: number;
    constraints: number;
    sha256: string;
  }>;
  starterQuestions: string[];
  constraints: ChatConstraint[];
  chunks: ChatChunk[];
}

export interface ChatAnswer {
  mode: string;
  query: string;
  noMatch: boolean;
  matchedRoutes?: string[];
  summary: string;
  matchedConstraints: ChatConstraint[];
  hits: Array<ChatChunk & { score: number; citation: string }>;
  hebrewQuotes: Array<{ text: string; citation: string; docTitle: string; corpusIds: string[] }>;
  corpusIds: string[];
  citations: string[];
}

export function normalizeHebrew(str: string): string;
export function tokenize(text: string): string[];
export function createRetriever(indexData: ChatIndexData): unknown;
export function formatCitation(item: { displayPath: string; lineStart: number; lineEnd: number }): string;
export function answerQuestion(retriever: unknown, rawQuery: string, options?: { topK?: number }): ChatAnswer;
export function detectWebGPU(): boolean;

// v0.3.1 adoption additions (vendored glyphbot v0.2.0 runtime).
export function guardIndex(index: ChatIndexData, opts?: { bannedTerms?: string[] }): ChatIndexData;

export interface BrowserHarnessOptions {
  indexData?: ChatIndexData;
  indexUrl?: string;
  topK?: number;
  maxAttempts?: number;
  fetchImpl?: typeof fetch;
  log?: unknown;
  bannedTerms?: string[];
  executor?: unknown;
  webllm?: unknown;
}

export interface BrowserHarness {
  retriever: unknown;
  webgpuAvailable: boolean;
  hasTier2: boolean;
  getTier2Status(): string;
  askTier1(query: string, askOpts?: { topK?: number }): ChatAnswer;
  ask(query: string, askOpts?: { preferTier2?: boolean; topK?: number; maxAttempts?: number }): Promise<unknown>;
  warmupTier2(): Promise<boolean>;
  getLog(): unknown;
  dispose(): Promise<void>;
}

export function createBrowserHarness(opts: BrowserHarnessOptions): Promise<BrowserHarness>;
export const RECOMMENDED_WEBLLM_MODELS: Record<string, string>;

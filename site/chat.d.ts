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

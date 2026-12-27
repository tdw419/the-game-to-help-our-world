// Tier 1 chatbot engine for The Game to Help Our World — v0.3.1 facade.
// Single source of truth: the vendored zero-dependency `glyphbot` v0.2.0 ESM
// runtime (site/vendor/glyphbot/). Intent routes are no longer hardcoded here;
// they are consumed from index.routes in site/data/chat_index.json and every
// index bundle is validated fail-closed via guardIndex() before use.
//
// Re-exported surface (backwards-compatible with site/chat.d.ts):
//   normalizeHebrew, tokenize, createRetriever, answerQuestion, formatCitation,
//   detectWebGPU  — plus the adoption additions:
//   guardIndex, createBrowserHarness, RECOMMENDED_WEBLLM_MODELS.
//
// Tier 2 progressive enhancement seam: call detectWebGPU() and pass a WebLLM
// executor (or `webllm` options) into createBrowserHarness for gated local prose.

export {
  normalizeHebrew,
  tokenize,
  createRetriever,
  answerQuestion,
  formatCitation,
  detectWebGPU,
  guardIndex,
  createBrowserHarness,
  RECOMMENDED_WEBLLM_MODELS,
} from './vendor/glyphbot/index.js';

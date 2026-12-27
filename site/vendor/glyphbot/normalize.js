// Bilingual (English + Hebrew) normalization and tokenization. Pure functions,
// zero dependencies. The Hebrew side is finals-mapped exactly like the upstream
// citation corpus (final letters fold to base: ך→כ, ם→מ, ן→נ, ף→פ, ץ→צ).
const FINAL_MAP = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
const HEBREW_MARK_RE = /[\u0591-\u05c7\u200e-\u200f\ufeff]/g;
const FINAL_RE = /[ךםןףץ]/g;
const HEBREW_WORD_RE = /^[א-ת]+$/;
const HEBREW_PREFIX_RE = /^(?:ול|וב|וכ|ומ|וה|[ובכלמהש])([א-ת]{2,})$/;
const STOPWORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does", "for",
    "from", "get", "has", "have", "how", "i", "if", "in", "into", "is", "it",
    "its", "me", "my", "of", "on", "or", "our", "s", "so", "t", "that", "the",
    "their", "them", "there", "they", "this", "to", "us", "was", "we", "what",
    "when", "where", "which", "who", "why", "will", "with", "you", "your",
]);
export function isHebrewWord(tok) {
    return HEBREW_WORD_RE.test(tok);
}
export function normalizeHebrew(str) {
    return String(str || "")
        .replace(HEBREW_MARK_RE, "")
        .replace(FINAL_RE, (ch) => FINAL_MAP[ch] || ch);
}
function stemEnglish(word) {
    if (word.length <= 3)
        return word;
    if (word.endsWith("ies") && word.length > 4)
        return word.slice(0, -3) + "y";
    if (word.endsWith("ing") && word.length > 5)
        return word.slice(0, -3);
    if (word.endsWith("ed") && word.length > 4)
        return word.slice(0, -2);
    if (word.endsWith("es") && word.length > 4)
        return word.slice(0, -2);
    if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3)
        return word.slice(0, -1);
    return word;
}
export function tokenize(text) {
    const norm = normalizeHebrew(text).toLowerCase();
    const raw = norm.match(/[a-z0-9_.-]+|[א-ת]+/g) || [];
    const out = [];
    for (const tok of raw) {
        if (HEBREW_WORD_RE.test(tok)) {
            out.push(tok);
            const stripped = tok.match(HEBREW_PREFIX_RE);
            if (stripped)
                out.push(stripped[1]);
        }
        else {
            const cleaned = tok.replace(/^[.-]+|[.-]+$/g, "");
            if (!cleaned || STOPWORDS.has(cleaned))
                continue;
            out.push(cleaned);
            const stemmed = stemEnglish(cleaned);
            if (stemmed !== cleaned)
                out.push(stemmed);
        }
    }
    return out;
}

/**
 * Minimal, zero-dependency, XSS-safe Markdown to HTML renderer.
 */
export function escapeHtml(input) {
    return input
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}
function renderInline(line) {
    let out = escapeHtml(line);
    // Inline code
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Bold
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    // Links [label](url) — allow http(s), /, # only
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
        const safe = /^(https?:\/\/|\/|#|\.\/)/.test(href.trim()) ? href.trim() : '#';
        return `<a href="${safe}">${label}</a>`;
    });
    return out;
}
export function renderMarkdown(markdown) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const html = [];
    let inList = false;
    let inCode = false;
    let codeLines = [];
    const closeList = () => {
        if (inList) {
            html.push('</ul>');
            inList = false;
        }
    };
    for (const raw of lines) {
        if (raw.trim().startsWith('```')) {
            closeList();
            if (!inCode) {
                inCode = true;
                codeLines = [];
            }
            else {
                html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
                inCode = false;
            }
            continue;
        }
        if (inCode) {
            codeLines.push(raw);
            continue;
        }
        const trimmed = raw.trim();
        if (!trimmed) {
            closeList();
            continue;
        }
        const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
        if (heading) {
            closeList();
            const level = heading[1].length;
            html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
            continue;
        }
        if (/^---+$/.test(trimmed)) {
            closeList();
            html.push('<hr>');
            continue;
        }
        if (trimmed.startsWith('> ')) {
            closeList();
            html.push(`<blockquote>${renderInline(trimmed.slice(2))}</blockquote>`);
            continue;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            if (!inList) {
                html.push('<ul>');
                inList = true;
            }
            html.push(`<li>${renderInline(trimmed.slice(2))}</li>`);
            continue;
        }
        closeList();
        html.push(`<p>${renderInline(trimmed)}</p>`);
    }
    closeList();
    if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
    }
    return html.join('\n');
}

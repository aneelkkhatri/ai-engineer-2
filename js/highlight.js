// Lightweight, safe syntax highlighter for Python & TypeScript snippets.
// Always escapes HTML entities first so code is strictly safe to inject into <pre><code>.

export function escapeHTML(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Safely renders inline `code` and **bold** spans after escaping all HTML.
export function formatInline(str = '') {
  return escapeHTML(str)
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

const PY_KEYWORDS = new Set([
  'async', 'await', 'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'in',
  'while', 'try', 'except', 'finally', 'with', 'as', 'import', 'from', 'pass',
  'raise', 'yield', 'lambda', 'not', 'and', 'or', 'is', 'True', 'False', 'None',
  'break', 'continue', 'match', 'case'
]);

const TS_KEYWORDS = new Set([
  'async', 'await', 'function', 'const', 'let', 'var', 'return', 'if', 'else',
  'for', 'of', 'in', 'while', 'try', 'catch', 'finally', 'throw', 'new', 'import',
  'from', 'export', 'type', 'interface', 'class', 'extends', 'implements',
  'true', 'false', 'null', 'undefined', 'break', 'continue', 'switch', 'case', 'as'
]);

const TOKEN_RE_PY = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|f?"(?:\\.|[^"\\])*"|f?'(?:\\.|[^'\\])*')|(@[A-Za-z_]\w*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;
const TOKEN_RE_TS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$]*\b)/g;

export function highlightCode(code, lang = 'py') {
  const escaped = escapeHTML(code.trim());
  if (lang === 'py') {
    return escaped.replace(TOKEN_RE_PY, (match, comment, str, dec, num, ident) => {
      if (comment) return `<span class="tok-cm">${comment}</span>`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (dec) return `<span class="tok-dec">${dec}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      if (ident) {
        if (PY_KEYWORDS.has(ident)) return `<span class="tok-kw">${ident}</span>`;
        if (/^[A-Z][A-Za-z0-9_]*$/.test(ident)) return `<span class="tok-ty">${ident}</span>`;
      }
      return match;
    });
  }

  return escaped.replace(TOKEN_RE_TS, (match, comment, str, num, ident) => {
    if (comment) return `<span class="tok-cm">${comment}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    if (ident) {
      if (TS_KEYWORDS.has(ident)) return `<span class="tok-kw">${ident}</span>`;
      if (/^[A-Z][A-Za-z0-9_]*$/.test(ident)) return `<span class="tok-ty">${ident}</span>`;
    }
    return match;
  });
}

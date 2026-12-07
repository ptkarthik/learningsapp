/**
 * Tiny inline formatter for lesson text: `code`, **bold**, *italic* and [label](url).
 * It returns tokens rather than HTML so the renderer never injects markup.
 * Only https:, http: and site-relative (/…) links become links; anything else stays plain text.
 */
export type InlineToken =
  | { t: 'text'; v: string }
  | { t: 'code'; v: string }
  | { t: 'strong'; v: InlineToken[] }
  | { t: 'em'; v: InlineToken[] }
  | { t: 'link'; v: InlineToken[]; href: string };

export const isSafeHref = (href: string) => /^https?:\/\//i.test(href) || /^\/(?!\/)/.test(href);

export function parseInline(src: string): InlineToken[] {
  const out: InlineToken[] = [];
  let buf = '';
  const flush = () => {
    if (buf) out.push({ t: 'text', v: buf });
    buf = '';
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length && '`*[]()\\'.includes(src[i + 1]!)) {
      buf += src[i + 1];
      i += 2;
      continue;
    }
    if (ch === '`') {
      const end = src.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        out.push({ t: 'code', v: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (ch === '*' && src[i + 1] === '*') {
      const end = src.indexOf('**', i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: 'strong', v: parseInline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (ch === '*' && src[i + 1] !== '*' && src[i + 1] !== ' ') {
      const end = src.indexOf('*', i + 1);
      if (end > i + 1 && src[end - 1] !== ' ') {
        flush();
        out.push({ t: 'em', v: parseInline(src.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const close = src.indexOf('](', i + 1);
      const paren = close > 0 ? src.indexOf(')', close + 2) : -1;
      if (close > i && paren > close) {
        const label = src.slice(i + 1, close);
        const href = src.slice(close + 2, paren).trim();
        if (isSafeHref(href) && label.length > 0) {
          flush();
          out.push({ t: 'link', v: parseInline(label), href });
          i = paren + 1;
          continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

/** Plain-text version (for search snippets and accessible names). */
export const inlineToText = (tokens: InlineToken[]): string =>
  tokens.map((tk) => (tk.t === 'text' || tk.t === 'code' ? tk.v : inlineToText(tk.v))).join('');

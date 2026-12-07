import { Fragment } from 'react';
import { parseInline, type InlineToken } from '@devskill/shared';

function render(tokens: InlineToken[]): React.ReactNode {
  return tokens.map((t, i) => {
    switch (t.t) {
      case 'text':
        return <Fragment key={i}>{t.v}</Fragment>;
      case 'code':
        return (
          <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em] text-fg">
            {t.v}
          </code>
        );
      case 'strong':
        return (
          <strong key={i} className="font-semibold text-fg">
            {render(t.v)}
          </strong>
        );
      case 'em':
        return <em key={i}>{render(t.v)}</em>;
      case 'link': {
        const external = /^https?:/i.test(t.href);
        return (
          <a
            key={i}
            href={t.href}
            className="font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {render(t.v)}
          </a>
        );
      }
    }
  });
}

/** Renders lesson text with `code`, **bold**, *italic* and safe links. Never injects HTML. */
export function Inline({ text }: { text: string }) {
  return <>{render(parseInline(text))}</>;
}

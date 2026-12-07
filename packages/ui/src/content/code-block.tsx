'use client';
import { useId, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '../cn';
import { Inline } from './inline';

export interface LineNote {
  from: number;
  to: number;
  note: string;
}

/** Copy-to-clipboard button. Shows a confirmation for 2 seconds; reports failure instead of pretending. */
export function CopyButton({ text, label = 'Copy code' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-3.5"
    >
      {state === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}
      </span>
    </button>
  );
}

/**
 * Read-only code with line numbers, an optional caption/language label, and line notes.
 * Selecting a note highlights its lines. (Syntax highlighting and running code arrive with the Phase 3 playground.)
 */
export function CodeBlock({
  code,
  language,
  caption,
  lineNotes = [],
  footer,
  className,
}: {
  code: string;
  language: string;
  caption?: string;
  lineNotes?: LineNote[];
  footer?: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const lines = code.replace(/\n$/, '').split('\n');
  const highlight = active !== null ? lineNotes[active] : undefined;
  const width = String(lines.length).length;
  return (
    <figure className={cn('overflow-hidden rounded-lg border border-border bg-surface-2', className)}>
      <figcaption className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs text-fg-muted">
        <span className="font-mono font-medium uppercase tracking-wide">{language}</span>
        {caption && <span className="truncate">· {caption}</span>}
        <span className="ml-auto">
          <CopyButton text={code} />
        </span>
      </figcaption>
      <pre
        className="overflow-x-auto py-3 text-[13px] leading-6"
        tabIndex={0}
        aria-label={`${language} code${caption ? `: ${caption}` : ''}`}
      >
        <code className="block min-w-max font-mono">
          {lines.map((line, i) => {
            const n = i + 1;
            const on = highlight && n >= highlight.from && n <= highlight.to;
            return (
              <span key={i} className={cn('block pr-4', on && 'bg-accent-soft')} data-line={n}>
                <span
                  aria-hidden="true"
                  className="inline-block select-none pr-4 pl-3 text-right text-fg-subtle"
                  style={{ width: `${width + 3}ch` }}
                >
                  {n}
                </span>
                {line || ' '}
              </span>
            );
          })}
        </code>
      </pre>
      {lineNotes.length > 0 && (
        <div className="border-t border-border px-3 py-2">
          <p id={`${id}-notes`} className="mb-1 text-xs font-medium text-fg-muted">
            Line notes — select one to highlight its lines
          </p>
          <ul aria-labelledby={`${id}-notes`} className="space-y-1">
            {lineNotes.map((n, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={active === i}
                  onClick={() => setActive(active === i ? null : i)}
                  className={cn(
                    'w-full rounded-md px-2 py-1 text-left text-sm text-fg-muted hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-ring',
                    active === i && 'bg-accent-soft text-accent-soft-fg',
                  )}
                >
                  <span className="mr-2 font-mono text-xs font-semibold">
                    {n.from === n.to ? `L${n.from}` : `L${n.from}–${n.to}`}
                  </span>
                  <Inline text={n.note} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {footer && <div className="border-t border-border px-3 py-2 text-xs text-fg-muted">{footer}</div>}
    </figure>
  );
}

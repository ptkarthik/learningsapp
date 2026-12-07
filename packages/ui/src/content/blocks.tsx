'use client';
import { createContext, useContext } from 'react';
import { AlertTriangle, CheckCircle2, Info, Lightbulb, OctagonAlert } from 'lucide-react';
import type { Block, ImplementationBody } from '@devskill/shared';
import { cn } from '../cn';
import { Badge } from '../components/display';
import { CodeBlock } from './code-block';
import { Inline } from './inline';

export interface LessonLanguage {
  slug: string;
  name: string;
}
export interface LessonImplementation {
  language: string;
  role: string;
  body: ImplementationBody;
  status?: string;
}
interface LessonContextValue {
  /** The learner's selected language slug. */
  language: string;
  languages: LessonLanguage[];
  implementations: LessonImplementation[];
}
const LessonContext = createContext<LessonContextValue>({ language: '', languages: [], implementations: [] });
export const LessonProvider = LessonContext.Provider;

const nameOf = (languages: LessonLanguage[], slug: string) =>
  languages.find((l) => l.slug === slug)?.name ?? slug;

/** Pick the selected language if available, otherwise the first available in the lesson's language order. */
export function resolveLanguage(
  available: string[],
  selected: string,
  order: LessonLanguage[],
): string | undefined {
  if (available.includes(selected)) return selected;
  return order.map((l) => l.slug).find((s) => available.includes(s)) ?? available[0];
}

function FallbackNote({ wanted, shown }: { wanted: string; shown: string }) {
  const { languages } = useContext(LessonContext);
  return (
    <p className="mb-2 text-xs text-fg-muted" role="note">
      Not available in {nameOf(languages, wanted)} yet — showing {nameOf(languages, shown)}.
    </p>
  );
}

const calloutStyle = {
  note: { icon: Info, cls: 'bg-info-soft text-info-soft-fg', label: 'Note' },
  tip: { icon: Lightbulb, cls: 'bg-success-soft text-success-soft-fg', label: 'Tip' },
  warning: { icon: AlertTriangle, cls: 'bg-warning-soft text-warning-soft-fg', label: 'Warning' },
  danger: { icon: OctagonAlert, cls: 'bg-danger-soft text-danger-soft-fg', label: 'Important' },
} as const;

function Reveal({ summary, children }: { summary: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group rounded-md border border-border bg-surface">
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-ring">
        {summary}
      </summary>
      <div className="border-t border-border px-3 py-2 text-sm leading-relaxed whitespace-pre-line text-fg-muted">
        {children}
      </div>
    </details>
  );
}

function ImplementationEmbed({ role, caption }: { role: string; caption?: string }) {
  const { language, languages, implementations } = useContext(LessonContext);
  const candidates = implementations.filter((i) => i.role === role);
  const shown = resolveLanguage(
    candidates.map((c) => c.language),
    language,
    languages,
  );
  const impl = candidates.find((c) => c.language === shown);
  if (!impl) {
    return (
      <p className="rounded-md border border-dashed border-border p-3 text-sm text-fg-muted">
        No {role} implementation has been published yet.
      </p>
    );
  }
  const b = impl.body;
  return (
    <div data-language-dependent="true">
      {shown !== language && <FallbackNote wanted={language} shown={shown!} />}
      <CodeBlock
        code={b.code}
        language={nameOf(languages, impl.language)}
        caption={caption}
        lineNotes={b.lineNotes}
        footer={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {b.timeComplexity && (
              <span>
                Time: <span className="font-mono text-fg">{b.timeComplexity}</span>
              </span>
            )}
            {b.spaceComplexity && (
              <span>
                Space: <span className="font-mono text-fg">{b.spaceComplexity}</span>
              </span>
            )}
            {b.expectedStdout && (
              <span>
                Expected output:{' '}
                <span className="font-mono text-fg">{b.expectedStdout.trim().replace(/\n/g, ' ⏎ ')}</span>
              </span>
            )}
            <Badge
              tone="neutral"
              title="Automatic execution checks arrive with the code playground (Phase 3)."
            >
              Not yet run by the platform
            </Badge>
          </div>
        }
      />
      {b.languageNotes && (
        <p className="mt-2 text-sm text-fg-muted">
          <span className="font-medium text-fg">{nameOf(languages, impl.language)} note: </span>
          <Inline text={b.languageNotes} />
        </p>
      )}
    </div>
  );
}

function CodeVariants({ variants, caption }: { variants: Record<string, string>; caption?: string }) {
  const { language, languages } = useContext(LessonContext);
  const shown = resolveLanguage(Object.keys(variants), language, languages)!;
  return (
    <div data-language-dependent="true">
      {shown !== language && <FallbackNote wanted={language} shown={shown} />}
      <CodeBlock code={variants[shown]!} language={nameOf(languages, shown)} caption={caption} />
    </div>
  );
}

export function ContentBlock({ block }: { block: Block }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p className="leading-relaxed text-fg-muted">
          <Inline text={block.text} />
        </p>
      );
    case 'heading':
      return (
        <h4 className="pt-2 text-base font-semibold text-fg">
          <Inline text={block.text} />
        </h4>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          className={cn(
            'space-y-1.5 pl-5 leading-relaxed text-fg-muted',
            block.ordered ? 'list-decimal' : 'list-disc',
          )}
        >
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline text={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'callout': {
      const s = calloutStyle[block.tone];
      return (
        <aside className={cn('flex gap-3 rounded-md p-3 text-sm', s.cls)} aria-label={block.title ?? s.label}>
          <s.icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div>
            {block.title && <p className="font-semibold">{block.title}</p>}
            <p className="leading-relaxed">
              <Inline text={block.text} />
            </p>
          </div>
        </aside>
      );
    }
    case 'code':
      return <CodeBlock code={block.code} language={block.language} caption={block.caption} />;
    case 'code_variants':
      return <CodeVariants variants={block.variants} caption={block.caption} />;
    case 'code_ref':
      return <ImplementationEmbed role={block.role} caption={block.caption} />;
    case 'table':
      return (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            {block.caption && (
              <caption className="border-b border-border bg-surface-2 px-3 py-2 text-left text-xs font-medium text-fg-muted">
                {block.caption}
              </caption>
            )}
            <thead className="bg-surface-2 text-xs text-fg-muted">
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 font-semibold">
                    {h ? <Inline text={h} /> : <span className="sr-only">Row label</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i} className="border-t border-border align-top">
                  {r.map((cell, j) => {
                    const Cell = j === 0 ? 'th' : 'td';
                    return (
                      <Cell
                        key={j}
                        {...(j === 0 ? { scope: 'row' } : {})}
                        className={cn('px-3 py-2 text-fg-muted', j === 0 && 'font-medium text-fg')}
                      >
                        <Inline text={cell} />
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'steps':
      return (
        <ol className="space-y-3">
          {block.items.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-soft-fg"
              >
                {i + 1}
              </span>
              <div>
                <p className="font-medium text-fg">
                  <span className="sr-only">Step {i + 1}: </span>
                  <Inline text={s.title} />
                </p>
                <p className="text-sm leading-relaxed text-fg-muted">
                  <Inline text={s.text} />
                </p>
              </div>
            </li>
          ))}
        </ol>
      );
    case 'exercise':
      return (
        <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
          <p className="flex gap-2 font-medium text-fg">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>
              <span className="sr-only">Exercise: </span>
              <Inline text={block.prompt} />
            </span>
          </p>
          {block.hint && (
            <Reveal summary="Show hint">
              <Inline text={block.hint} />
            </Reveal>
          )}
          {block.solution && (
            <Reveal summary="Show solution">
              <Inline text={block.solution} />
            </Reveal>
          )}
        </div>
      );
    case 'qa':
      return (
        <div className="space-y-2">
          {block.items.map((item, i) => (
            <Reveal key={i} summary={<Inline text={item.q} />}>
              <Inline text={item.a} />
            </Reveal>
          ))}
        </div>
      );
  }
}

export function ContentBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) => (
        <ContentBlock key={i} block={b} />
      ))}
    </div>
  );
}

'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BadgeCheck, Clock, Columns2, ExternalLink, Eye } from 'lucide-react';
import { Alert, Badge, Button, Select, cn } from '@devskill/ui';
import { CodeBlock, ContentBlocks, Inline, LessonProvider } from '@devskill/ui/content';
import { levelLabel, sectionLabel, type LessonDto, type SkillLevel } from '@devskill/shared';
import { useMe } from '@/lib/queries';
import { StatusBadge } from './status-badge';

const LANG_KEY = 'devskill.language';
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

function setQuery(key: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  window.history.replaceState(window.history.state, '', url);
}

export function LessonView({
  lesson,
  initialLanguage,
  initialLevel,
}: {
  lesson: LessonDto;
  initialLanguage?: string;
  initialLevel?: string;
}) {
  const me = useMe();
  const langSlugs = lesson.languages.map((l) => l.slug);
  const levels = lesson.levels.map((l) => l.level);
  const [language, setLanguage] = useState(() =>
    initialLanguage && langSlugs.includes(initialLanguage) ? initialLanguage : (langSlugs[0] ?? ''),
  );
  const [level, setLevel] = useState<SkillLevel | undefined>(() =>
    levels.includes(initialLevel as SkillLevel) ? (initialLevel as SkillLevel) : levels[0],
  );
  const [compare, setCompare] = useState(false);

  // Without ?lang, prefer the language chosen earlier on this device, then the profile's preferred language.
  useEffect(() => {
    if (initialLanguage && langSlugs.includes(initialLanguage)) return;
    const stored = window.localStorage.getItem(LANG_KEY);
    const preferred = me.data?.profile.preferredLanguage;
    const pick = [stored, preferred].find((l): l is string => !!l && langSlugs.includes(l));
    if (pick) setLanguage(pick);
  }, [me.data?.profile.preferredLanguage]);

  const chooseLanguage = (l: string) => {
    setLanguage(l);
    window.localStorage.setItem(LANG_KEY, l);
    setQuery('lang', l);
  };
  const chooseLevel = (l: SkillLevel) => {
    setLevel(l);
    setQuery('level', l);
  };

  const current = lesson.levels.find((l) => l.level === level);
  const primary = lesson.technologies.find((t) => t.isPrimary) ?? lesson.technologies[0];
  const aiAssisted = lesson.levels.some((l) => l.sections.some((s) => s.authorKind === 'ai'));
  // Runnable code: implementations or code variants (languages), or fixed-language code blocks other than plain text.
  const hasCode =
    lesson.languages.length > 0 ||
    lesson.levels.some((l) =>
      l.sections.some((s) => s.body.blocks.some((b) => b.type === 'code' && b.language !== 'text')),
    );
  const brokenRefs = lesson.references.filter(
    (r) => r.lastStatus !== null && (r.lastStatus < 200 || r.lastStatus >= 400),
  );
  const implLanguages = useMemo(
    () =>
      lesson.languages.filter((l) =>
        lesson.implementations.some((i) => i.language === l.slug && i.role === 'reference'),
      ),
    [lesson],
  );

  return (
    <LessonProvider
      value={{ language, languages: lesson.languages, implementations: lesson.implementations }}
    >
      <article className="space-y-6">
        {lesson.preview && (
          <Alert tone="warning" title="Preview — includes unpublished drafts">
            Learners only see published revisions. Each section below shows its review status.
          </Alert>
        )}
        <header className="space-y-3">
          {primary && !lesson.preview && (
            <nav aria-label="Breadcrumb" className="text-sm text-fg-muted">
              <Link href="/learn" className="hover:text-fg">
                Catalogue
              </Link>{' '}
              /{' '}
              <Link href={`/learn/${primary.slug}`} className="hover:text-fg">
                {primary.name}
              </Link>
            </nav>
          )}
          <h1 className="text-3xl font-semibold tracking-tight">{lesson.title}</h1>
          {lesson.summary && <p className="max-w-3xl text-lg text-fg-muted">{lesson.summary}</p>}
          <div className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <Badge tone="accent">{levelLabel(lesson.baseDifficulty)}</Badge>
            {lesson.estMinutes && (
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden="true" className="size-4" /> {lesson.estMinutes} min
              </span>
            )}
            {lesson.preview && <StatusBadge status={lesson.status} />}
            {lesson.lastReviewedAt && (
              <span className="inline-flex items-center gap-1">
                <BadgeCheck aria-hidden="true" className="size-4 text-success" /> Last reviewed{' '}
                {/* formatted in the reader's locale and time zone, so server and browser text can differ */}
                <time dateTime={lesson.lastReviewedAt} suppressHydrationWarning>
                  {fmtDate(lesson.lastReviewedAt)}
                </time>
              </span>
            )}
          </div>
          {!lesson.preview && aiAssisted && (
            <p className="text-xs text-fg-subtle">
              Drafted and checked by AI before publication; not yet reviewed by a human expert.
              {hasCode &&
                ' Its code examples were run during that check. Automatic execution checks in the platform arrive with the code playground.'}
            </p>
          )}
          {lesson.techVersionNote && <p className="text-xs text-fg-subtle">{lesson.techVersionNote}</p>}
          {lesson.prerequisites.length > 0 && (
            <p className="text-sm text-fg-muted">
              Before you start:{' '}
              {lesson.prerequisites.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 && ', '}
                  <Link
                    href={`/concepts/${p.slug}`}
                    className="font-medium text-accent hover:text-accent-hover"
                  >
                    {p.title}
                  </Link>
                  {p.strength === 'recommended' && ' (recommended)'}
                </span>
              ))}
            </p>
          )}
        </header>

        {levels.length === 0 ? (
          <p className="text-fg-muted">No sections have been published for this lesson yet.</p>
        ) : (
          <>
            <div className="sticky top-14 z-30 -mx-4 flex flex-wrap items-center gap-3 border-y border-border bg-bg/90 px-4 py-2 backdrop-blur">
              <div role="tablist" aria-label="Level" className="flex gap-1">
                {levels.map((l) => (
                  <button
                    key={l}
                    role="tab"
                    type="button"
                    id={`tab-${l}`}
                    aria-selected={l === level}
                    aria-controls="lesson-panel"
                    onClick={() => chooseLevel(l)}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring',
                      l === level &&
                        'bg-accent-soft text-accent-soft-fg hover:bg-accent-soft hover:text-accent-soft-fg',
                    )}
                  >
                    {levelLabel(l)}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-2">
                {lesson.languages.length > 0 && (
                  <>
                    <label htmlFor="lesson-language" className="text-sm text-fg-muted">
                      Language
                    </label>
                    <Select
                      id="lesson-language"
                      value={language}
                      onChange={(e) => chooseLanguage(e.target.value)}
                      className="w-36"
                    >
                      {lesson.languages.map((l) => (
                        <option key={l.slug} value={l.slug}>
                          {l.name}
                        </option>
                      ))}
                    </Select>
                  </>
                )}
                {implLanguages.length >= 2 && (
                  <Button
                    variant={compare ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-pressed={compare}
                    onClick={() => setCompare((c) => !c)}
                  >
                    <Columns2 aria-hidden="true" /> Compare languages
                  </Button>
                )}
              </div>
            </div>

            {compare && <CompareView lesson={lesson} languages={implLanguages} primary={language} />}

            <div className="grid gap-8 xl:grid-cols-[13rem_minmax(0,1fr)]">
              <aside className="hidden xl:block">
                <nav aria-label="On this page" className="sticky top-32 space-y-1 text-sm">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-fg-subtle uppercase">
                    On this page
                  </p>
                  {current?.sections.map((s) => (
                    <a
                      key={s.kind}
                      href={`#${s.kind}`}
                      className="block rounded px-2 py-1 text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      {sectionLabel(s.kind)}
                    </a>
                  ))}
                  {lesson.references.length > 0 && (
                    <a
                      href="#references"
                      className="block rounded px-2 py-1 text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      References
                    </a>
                  )}
                </nav>
              </aside>
              <div
                id="lesson-panel"
                role="tabpanel"
                aria-labelledby={level ? `tab-${level}` : undefined}
                className="min-w-0 space-y-10"
              >
                {lesson.objectives.some((o) => o.level === level) && (
                  <section
                    aria-labelledby="objectives"
                    className="rounded-lg border border-border bg-surface p-4"
                  >
                    <h2 id="objectives" className="mb-2 text-sm font-semibold">
                      By the end of this level you can
                    </h2>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
                      {lesson.objectives
                        .filter((o) => o.level === level)
                        .map((o, i) => (
                          <li key={i}>
                            <Inline text={o.text} />
                          </li>
                        ))}
                    </ul>
                  </section>
                )}
                {current?.sections.map((s) => (
                  <section
                    key={s.kind}
                    id={s.kind}
                    aria-labelledby={`h-${s.kind}`}
                    className="scroll-mt-32 space-y-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 id={`h-${s.kind}`} className="text-xl font-semibold tracking-tight">
                        {sectionLabel(s.kind)}
                      </h2>
                      {lesson.preview && <StatusBadge status={s.status} />}
                    </div>
                    <ContentBlocks blocks={s.body.blocks} />
                  </section>
                ))}
                {lesson.references.length > 0 && (
                  <section
                    id="references"
                    aria-labelledby="h-references"
                    className="scroll-mt-32 space-y-3 border-t border-border pt-6"
                  >
                    <h2 id="h-references" className="text-xl font-semibold tracking-tight">
                      References
                    </h2>
                    <ul className="space-y-2 text-sm">
                      {lesson.references.map((r) => {
                        const broken = brokenRefs.includes(r);
                        return (
                          <li key={r.url} className="flex flex-wrap items-center gap-2">
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-accent hover:text-accent-hover"
                            >
                              {r.title} <ExternalLink aria-hidden="true" className="size-3.5" />
                            </a>
                            {r.publisher && <span className="text-fg-muted">— {r.publisher}</span>}
                            {r.isOfficial && <Badge tone="success">Official</Badge>}
                            {broken && (
                              <Badge tone="danger">
                                <AlertTriangle aria-hidden="true" className="size-3" /> Link check failed
                              </Badge>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          </>
        )}
        {lesson.preview && (
          <p className="flex items-center gap-1 text-xs text-fg-subtle">
            <Eye aria-hidden="true" className="size-3.5" /> Preview generated from the newest revision of each
            section.
          </p>
        )}
      </article>
    </LessonProvider>
  );
}

function CompareView({
  lesson,
  languages,
  primary,
}: {
  lesson: LessonDto;
  languages: { slug: string; name: string }[];
  primary: string;
}) {
  const [left, setLeft] = useState(languages.some((l) => l.slug === primary) ? primary : languages[0]!.slug);
  const [right, setRight] = useState(languages.find((l) => l.slug !== left)?.slug ?? languages[0]!.slug);
  const impl = (slug: string) =>
    lesson.implementations.find((i) => i.language === slug && i.role === 'reference');
  return (
    <section aria-labelledby="compare-h" className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 id="compare-h" className="font-semibold">
        Compare reference implementations
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {[
          { value: left, set: setLeft, label: 'Left language' },
          { value: right, set: setRight, label: 'Right language' },
        ].map((side) => {
          const i = impl(side.value);
          const name = languages.find((l) => l.slug === side.value)?.name ?? side.value;
          return (
            <div key={side.label} className="min-w-0 space-y-2">
              <Select
                aria-label={side.label}
                value={side.value}
                onChange={(e) => side.set(e.target.value)}
                className="w-40"
              >
                {languages.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.name}
                  </option>
                ))}
              </Select>
              {i && (
                <>
                  <CodeBlock code={i.body.code} language={name} />
                  {i.body.languageNotes && (
                    <p className="text-sm text-fg-muted">
                      <Inline text={i.body.languageNotes} />
                    </p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ChevronDown, ListTree, Search } from 'lucide-react';
import { Input, Select, cn } from '@devskill/ui';
import { levelLabel, type CategoryDto, type ConceptSummaryDto, type SkillLevel } from '@devskill/shared';

const LEVEL_ORDER: SkillLevel[] = ['beginner', 'intermediate', 'advanced'];

const isCoding = (c: ConceptSummaryDto) => /coding|programs/.test(c.slug);
const isInterview = (c: ConceptSummaryDto) => c.slug.includes('interview') && !isCoding(c);

/** Rough "learn it in this order" ranking for interview and coding lessons, by slug keyword. */
const TOPIC_ORDER = [
  'basics', 'fundamentals', 'types', 'strings', 'arrays', 'oop', 'classes', 'collections', 'hashmap', 'maps',
  'exceptions', 'generics', 'functions', 'java8', 'streams', 'multithreading', 'concurrency', 'jvm', 'modern',
  'io-files', 'pytest', 'webdriver', 'waits', 'interactions', 'selenium4', 'api-and-http', 'questions',
  'images-and-containers', 'dockerfile', 'scenarios', 'core', 'advanced', 'design-patterns', 'automation',
];
/** This technology's own lessons first (in topic order), then other technologies', then SDET prep. */
const rank = (c: ConceptSummaryDto, techSlug: string) => {
  // The keyword that appears earliest in the slug names the topic ("waits-and-exceptions" -> waits).
  const tail = c.slug.replace(/^.*?interview-/, '');
  let i = -1;
  let at = Infinity;
  TOPIC_ORDER.forEach((k, idx) => {
    const p = tail.indexOf(k);
    if (p >= 0 && p < at) [i, at] = [idx, p];
  });
  const group = c.slug.startsWith(`${techSlug}-`) ? 0 : c.slug.startsWith('sdet-') ? 2000 : 1000;
  return group + (i < 0 ? TOPIC_ORDER.length : i);
};
const byTopic = (techSlug: string) => (a: ConceptSummaryDto, b: ConceptSummaryDto) =>
  rank(a, techSlug) - rank(b, techSlug) || a.title.localeCompare(b.title);

/** "Java Interview Questions: Arrays" -> "Arrays" on the Java list; other technologies keep their name. */
const shortTitle = (t: string, techName: string) => {
  const m = /^(.*?) Interview Questions:\s*(.*)$/.exec(t);
  if (m) return m[1] === techName ? m[2] : `${m[1]}: ${m[2]}`;
  return t.replace(/^SDET (Interview Prep|Coding Problems|Live Coding):\s*/, 'SDET: ');
};

/**
 * Left-hand topic list for a technology: every published lesson in collapsible groups (by level,
 * then interview questions and coding programs in topic order),
 * with a filter box and a switcher to jump to another technology.
 */
export function TopicSidebar({
  tech,
  concepts,
  currentSlug,
  catalogue,
}: {
  tech: { slug: string; name: string };
  concepts: ConceptSummaryDto[];
  currentSlug?: string;
  catalogue: CategoryDto[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(false); // small screens only

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const shown = q
      ? concepts.filter((c) => c.title.toLowerCase().includes(q) || c.slug.includes(q))
      : concepts;
    return [
      ...LEVEL_ORDER.map((level) => ({
        label: levelLabel(level),
        short: false,
        items: shown.filter((c) => c.baseDifficulty === level && !isInterview(c) && !isCoding(c)),
      })),
      { label: 'Interview questions', short: true, items: shown.filter(isInterview).sort(byTopic(tech.slug)) },
      { label: 'Coding programs', short: true, items: shown.filter(isCoding).sort(byTopic(tech.slug)) },
    ].filter((g) => g.items.length > 0);
  }, [concepts, filter, tech.slug]);

  // Expanded groups: the one holding the current lesson (or the first group) starts open.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [touched, setTouched] = useState(false);
  const defaultOpen = groups.find((g) => g.items.some((c) => c.slug === currentSlug))?.label ?? groups[0]?.label;
  const isOpen = (label: string) => filter.trim() !== '' || (touched ? expanded.has(label) : label === defaultOpen);
  const toggle = (label: string) => {
    const next = new Set(touched ? expanded : defaultOpen ? [defaultOpen] : []);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    setExpanded(next);
    setTouched(true);
  };

  const techOptions = catalogue.flatMap((cat) =>
    cat.technologies.filter((t) => t.conceptCount > 0).map((t) => ({ ...t, category: cat.name })),
  );

  return (
    <nav aria-label={`${tech.name} topics`} className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]">
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium lg:hidden"
        aria-expanded={open}
        aria-controls="topic-list"
        onClick={() => setOpen((o) => !o)}
      >
        <ListTree aria-hidden="true" className="size-4" />
        {tech.name} topics ({concepts.length})
        <ChevronDown
          aria-hidden="true"
          className={cn('ml-auto size-4 transition-transform', open && 'rotate-180')}
        />
      </button>

      <div
        id="topic-list"
        className={cn(
          'mt-2 flex-col gap-3 rounded-lg border border-border bg-surface p-3 lg:mt-0 lg:flex lg:max-h-[calc(100dvh-6rem)]',
          open ? 'flex' : 'hidden',
        )}
      >
        <div className="space-y-2">
          <label htmlFor="topic-tech" className="sr-only">
            Technology
          </label>
          <Select
            id="topic-tech"
            value={tech.slug}
            onChange={(e) => router.push(`/learn/${e.target.value}`)}
            className="w-full"
          >
            {techOptions.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name} ({t.conceptCount})
              </option>
            ))}
          </Select>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle"
            />
            <Input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={`Filter ${concepts.length} topics`}
              aria-label="Filter topics"
              className="pl-8"
            />
          </div>
        </div>

        <div className="-mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto px-1">
          {groups.length === 0 && <p className="px-2 text-sm text-fg-muted">No topic matches.</p>}
          {groups.map((g) => {
            const open = isOpen(g.label);
            const id = `topic-group-${g.label.toLowerCase().replace(/\s+/g, '-')}`;
            return (
              <div key={g.label} className="border-b border-border pb-1 last:border-b-0">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => toggle(g.label)}
                  className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs font-semibold tracking-wide text-fg-subtle uppercase hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <ChevronDown
                    aria-hidden="true"
                    className={cn('size-3.5 shrink-0 transition-transform', !open && '-rotate-90')}
                  />
                  <span className="flex-1">{g.label}</span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium tabular-nums normal-case">
                    {g.items.length}
                  </span>
                </button>
                {open && (
                  <ul id={id} className="mt-0.5 mb-1 space-y-0.5 pl-5">
                    {g.items.map((c) => {
                      const active = c.slug === currentSlug;
                      return (
                        <li key={c.slug}>
                          <Link
                            href={`/concepts/${c.slug}`}
                            aria-current={active ? 'page' : undefined}
                            title={c.title}
                            className={cn(
                              'block rounded px-2 py-1.5 text-sm leading-snug text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring',
                              active &&
                                'bg-accent-soft font-medium text-accent-soft-fg hover:bg-accent-soft hover:text-accent-soft-fg',
                            )}
                          >
                            {g.short ? shortTitle(c.title, tech.name) : c.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

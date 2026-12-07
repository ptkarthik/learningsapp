'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Layers, Search } from 'lucide-react';
import { Kbd, Spinner, cn } from '@devskill/ui';
import type { SearchResultDto } from '@devskill/shared';
import { api } from '@/lib/api';

type Item = { href: string; title: string; detail: string; kind: 'concept' | 'technology' };

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useSearch(q: string) {
  const term = useDebounced(q.trim(), 200);
  return useQuery({
    queryKey: ['search', term],
    queryFn: () => api<SearchResultDto>(`/search?q=${encodeURIComponent(term)}`),
    enabled: term.length >= 2,
    staleTime: 30_000,
  });
}

export function toItems(r?: SearchResultDto): Item[] {
  if (!r) return [];
  return [
    ...r.concepts.map((c) => ({
      href: `/concepts/${c.slug}`,
      title: c.title,
      detail: [c.technology, c.baseDifficulty].filter(Boolean).join(' · '),
      kind: 'concept' as const,
    })),
    ...r.technologies.map((t) => ({
      href: `/learn/${t.slug}`,
      title: t.name,
      detail: 'Technology',
      kind: 'technology' as const,
    })),
  ];
}

/** Search button + Ctrl/⌘K palette over published concepts and technologies (native <dialog> for focus handling). */
export function CommandPalette() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const search = useSearch(q);
  const items = toItems(search.data);

  const open = () => {
    dialog.current?.showModal();
    input.current?.focus();
  };
  const close = () => dialog.current?.close();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialog.current?.open) close();
        else open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => setActive(0), [search.data]);

  const go = (href: string) => {
    close();
    setQ('');
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = items[active];
      if (item) go(item.href);
      else if (q.trim().length >= 2) go(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm text-fg-muted hover:border-border-strong hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Search aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Search</span>
        <span className="hidden md:inline-flex">
          <Kbd>Ctrl K</Kbd>
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search lessons and technologies"
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-fg shadow-[var(--shadow-md)] backdrop:bg-black/40"
      >
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search aria-hidden="true" className="size-4 text-fg-subtle" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search lessons and technologies…"
            aria-label="Search"
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={listId}
            aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
          />
          {search.isFetching && <Spinner />}
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="max-h-80 overflow-y-auto p-2">
          {items.map((it, i) => (
            <li
              key={it.href}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(it.href)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm',
                i === active && 'bg-surface-2',
              )}
            >
              {it.kind === 'concept' ? (
                <BookOpen aria-hidden="true" className="size-4 text-accent" />
              ) : (
                <Layers aria-hidden="true" className="size-4 text-accent" />
              )}
              <span className="font-medium">{it.title}</span>
              <span className="ml-auto truncate text-xs text-fg-muted capitalize">{it.detail}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-4 py-2 text-xs text-fg-muted" aria-live="polite">
          {q.trim().length < 2
            ? 'Type at least 2 characters. Typos are fine.'
            : search.isError
              ? 'Search is unavailable right now.'
              : search.data && items.length === 0
                ? `No published lessons match “${q.trim()}”.`
                : search.data
                  ? `${items.length} result${items.length === 1 ? '' : 's'} · ↑↓ to move, Enter to open`
                  : 'Searching…'}
        </p>
      </dialog>
    </>
  );
}

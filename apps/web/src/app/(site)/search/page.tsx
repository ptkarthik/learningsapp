'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, Input, Skeleton } from '@devskill/ui';
import { toItems, useSearch } from '@/components/command-palette';

function SearchInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get('q') ?? '');
  const search = useSearch(q);
  const items = toItems(search.data);
  useEffect(() => {
    const t = setTimeout(
      () => router.replace(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search'),
      300,
    );
    return () => clearTimeout(t);
  }, [q, router]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      <Input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search lessons and technologies"
        aria-label="Search lessons and technologies"
        autoFocus
      />
      <p className="text-sm text-fg-muted" aria-live="polite">
        {q.trim().length < 2
          ? 'Type at least 2 characters.'
          : search.isError
            ? 'Search is unavailable right now.'
            : search.data
              ? `${items.length} result${items.length === 1 ? '' : 's'}`
              : 'Searching…'}
      </p>
      {search.isFetching && !search.data && <Skeleton className="h-16" />}
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.href}>
            <Link
              href={it.href}
              className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Card className="p-4 group-hover:border-border-strong">
                <p className="font-medium group-hover:text-accent">{it.title}</p>
                <p className="text-xs text-fg-muted capitalize">{it.detail}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}

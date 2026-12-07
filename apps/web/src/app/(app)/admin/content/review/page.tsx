'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Alert, Card, EmptyState, Select, Skeleton } from '@devskill/ui';
import { STATUS_LABELS, type ContentStatus } from '@devskill/shared';
import { useQueue } from '@/lib/content';
import { StatusBadge } from '@/components/content/status-badge';

const FILTERS: (ContentStatus | 'all')[] = ['all', 'ai_generated', 'in_review', 'verified'];

export default function ReviewQueuePage() {
  const queue = useQueue();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const items = (queue.data ?? []).filter((i) => filter === 'all' || i.status === filter);
  const groups = [...new Set(items.map((i) => i.concept.slug))].map((slug) => ({
    concept: items.find((i) => i.concept.slug === slug)!.concept,
    items: items.filter((i) => i.concept.slug === slug),
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-fg-muted">
          Read each revision carefully. Approving confirms it is accurate; you cannot approve content you
          wrote or imported.
        </p>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="queue-filter" className="text-sm text-fg-muted">
            Show
          </label>
          <Select
            id="queue-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="w-auto"
          >
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === 'all' ? 'Everything awaiting action' : STATUS_LABELS[f]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {queue.isPending && <Skeleton className="h-40" />}
      {queue.error && <Alert tone="danger">{queue.error.message}</Alert>}
      {queue.data && items.length === 0 && (
        <EmptyState
          icon={<ClipboardCheck />}
          title="Nothing to review"
          description="New drafts appear here when they are submitted or imported."
        />
      )}
      {groups.map((g) => (
        <Card key={g.concept.slug} className="overflow-hidden">
          <h2 className="border-b border-border bg-surface-2 px-4 py-2 text-sm font-semibold">
            {g.concept.title} <span className="font-normal text-fg-muted">({g.items.length})</span>
          </h2>
          <ul className="divide-y divide-border">
            {g.items.map((i) => (
              <li key={i.revisionId} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                <Link
                  href={`/admin/content/review/${i.revisionId}`}
                  className="font-medium text-accent hover:text-accent-hover"
                >
                  {i.slotLabel}
                </Link>
                <span className="text-xs text-fg-muted">
                  {i.authorKind === 'ai' ? 'AI-written' : (i.authorName ?? 'Unknown author')}
                </span>
                <span className="ml-auto">
                  <StatusBadge status={i.status} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

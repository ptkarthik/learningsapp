'use client';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button } from '@devskill/ui';
import type { EditorSlotDto } from '@devskill/shared';
import { api } from '@/lib/api';
import { contentKeys } from '@/lib/content';
import { StatusBadge } from './status-badge';

/** Breadcrumb, slot state and the "submit for review" action shared by section and implementation editors. */
export function EditorHeader({
  slug,
  conceptTitle,
  title,
  slot,
  dirty,
}: {
  slug: string;
  conceptTitle: string;
  title: string;
  slot?: EditorSlotDto;
  dirty: boolean;
}) {
  const qc = useQueryClient();
  const submit = useMutation({
    mutationFn: (id: string) => api(`/admin/content/revisions/${id}/submit`, { method: 'POST', json: {} }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: contentKeys.all });
    },
  });
  const open = slot?.open;
  return (
    <div className="space-y-3">
      <p className="text-sm text-fg-muted">
        <Link href="/admin/content" className="hover:text-fg">
          Content
        </Link>{' '}
        /{' '}
        <Link href={`/admin/content/${slug}`} className="hover:text-fg">
          {conceptTitle}
        </Link>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold">{title}</h2>
        {slot?.published && <Badge tone="success">Published v{slot.published.version}</Badge>}
        {open && (
          <>
            <StatusBadge status={open.status} />
            <span className="text-xs text-fg-muted">v{open.version}</span>
          </>
        )}
        {open?.status === 'draft' && (
          <Button
            variant="secondary"
            disabled={dirty}
            title={dirty ? 'Save your changes first' : undefined}
            loading={submit.isPending}
            onClick={() => submit.mutate(open.revisionId)}
          >
            Submit for review
          </Button>
        )}
        {open && open.status !== 'draft' && (
          <Button variant="secondary" asChild>
            <Link href={`/admin/content/review/${open.revisionId}`}>Open in review</Link>
          </Button>
        )}
      </div>
      {open?.reviewNotes && open.status === 'draft' && (
        <Alert tone="warning" title="Changes requested">
          {open.reviewNotes}
        </Alert>
      )}
      {open && open.status !== 'draft' && (
        <Alert tone="info">
          This revision is{' '}
          {open.status === 'verified' ? 'approved and waiting to be published' : 'waiting for review'}. Saving
          changes creates a new draft that replaces it in the queue.
        </Alert>
      )}
      {submit.error && <Alert tone="danger">{submit.error.message}</Alert>}
      {submit.isSuccess && <Alert tone="success">Submitted. A reviewer can now approve it.</Alert>}
    </div>
  );
}

/** Turn Zod/API issue paths like "blocks.2.text" into "2.text" keys for the block editor. */
export function blockErrors(issues: { path: string; message: string }[], prefix = 'blocks.') {
  return Object.fromEntries(
    issues.filter((i) => i.path.startsWith(prefix)).map((i) => [i.path.slice(prefix.length), i.message]),
  );
}

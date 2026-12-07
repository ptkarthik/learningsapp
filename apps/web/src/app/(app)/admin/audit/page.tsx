'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Card, Skeleton } from '@devskill/ui';
import type { AuditEntryDto, Paginated } from '@devskill/shared';
import { api } from '@/lib/api';

export default function AuditPage() {
  const log = useInfiniteQuery({
    queryKey: ['admin', 'audit'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api<Paginated<AuditEntryDto>>(`/admin/audit-log${pageParam ? `?before=${pageParam}` : ''}`),
    getNextPageParam: (last) => last.nextCursor,
  });
  const rows = log.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-2 text-left text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Actor</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">Target</th>
              <th className="px-4 py-2 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            {log.isPending && (
              <tr>
                <td colSpan={5} className="px-4 py-3">
                  <Skeleton className="h-5" />
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-2 text-fg-muted">
                  {new Date(r.at).toLocaleString()}
                </td>
                <td className="px-4 py-2">{r.actorEmail ?? (r.actorId ? r.actorId : 'system')}</td>
                <td className="px-4 py-2 font-mono text-xs">{r.action}</td>
                <td className="px-4 py-2 font-mono text-xs text-fg-muted">
                  {r.entityType ? `${r.entityType}:${r.entityId?.slice(0, 8)}` : '—'}
                </td>
                <td
                  className="max-w-xs truncate px-4 py-2 font-mono text-xs text-fg-muted"
                  title={r.diff ? JSON.stringify(r.diff) : ''}
                >
                  {r.diff ? JSON.stringify(r.diff) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {log.hasNextPage && (
        <Button variant="secondary" onClick={() => log.fetchNextPage()} loading={log.isFetchingNextPage}>
          Load older entries
        </Button>
      )}
    </div>
  );
}

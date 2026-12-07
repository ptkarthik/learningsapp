'use client';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Input, Select, Skeleton } from '@devskill/ui';
import { ROLES, type AdminUserDto, type Paginated, type Role } from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/queries';

export default function AdminUsersPage() {
  const me = useMe();
  const isSuper = me.data?.roles.includes('super_admin') ?? false;
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const users = useInfiniteQuery({
    queryKey: ['admin', 'users', q],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams();
      if (q) p.set('q', q);
      if (pageParam) p.set('cursor', pageParam);
      return api<Paginated<AdminUserDto>>(`/admin/users?${p}`);
    },
    getNextPageParam: (last) => last.nextCursor,
  });
  const rows = users.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-4">
      <Input
        type="search"
        placeholder="Search by name or email"
        aria-label="Search users"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />
      {!isSuper && <Alert tone="info">Only super admins can change roles.</Alert>}
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-2 text-left text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2 font-medium">User</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Roles</th>
              <th className="px-4 py-2 font-medium">Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.isPending &&
              Array.from({ length: 3 }, (_, i) => (
                <tr key={i}>
                  <td colSpan={4} className="px-4 py-3">
                    <Skeleton className="h-5" />
                  </td>
                </tr>
              ))}
            {rows.map((u) => (
              <UserRow key={u.id} user={u} canEdit={isSuper} selfId={me.data?.id} />
            ))}
            {!users.isPending && rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-fg-muted">
                  No users match “{q}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      {users.hasNextPage && (
        <Button variant="secondary" onClick={() => users.fetchNextPage()} loading={users.isFetchingNextPage}>
          Load more
        </Button>
      )}
    </div>
  );
}

function UserRow({ user, canEdit, selfId }: { user: AdminUserDto; canEdit: boolean; selfId?: string }) {
  const qc = useQueryClient();
  const [add, setAdd] = useState<Role | ''>('');
  const [error, setError] = useState<string | null>(null);
  const mutate = useMutation({
    mutationFn: ({ role, grant }: { role: Role; grant: boolean }) =>
      grant
        ? api(`/admin/users/${user.id}/roles`, { method: 'POST', json: { role } })
        : api(`/admin/users/${user.id}/roles/${role}`, { method: 'DELETE' }),
    onSuccess: () => {
      setError(null);
      setAdd('');
      return qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed'),
  });
  const missing = ROLES.filter((r) => !user.roles.includes(r));

  return (
    <tr className="border-b border-border last:border-0 align-top">
      <td className="px-4 py-3">
        <div className="font-medium">{user.name}</div>
        <div className="text-fg-muted">{user.email}</div>
      </td>
      <td className="space-x-1 px-4 py-3">
        <Badge tone={user.emailVerified ? 'success' : 'warning'}>
          {user.emailVerified ? 'Verified' : 'Unverified'}
        </Badge>
        {!user.onboardingComplete && <Badge>Not onboarded</Badge>}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-1">
          {user.roles.map((r) => (
            <Badge key={r} tone={r === 'learner' ? 'neutral' : 'accent'}>
              {r}
              {canEdit && r !== 'learner' && !(r === 'super_admin' && user.id === selfId) && (
                <button
                  type="button"
                  className="ml-0.5 rounded hover:text-danger"
                  aria-label={`Remove ${r} role from ${user.email}`}
                  onClick={() => mutate.mutate({ role: r as Role, grant: false })}
                >
                  ×
                </button>
              )}
            </Badge>
          ))}
        </div>
        {canEdit && missing.length > 0 && (
          <div className="mt-2 flex gap-2">
            <Select
              aria-label={`Role to grant ${user.email}`}
              className="h-8 w-36"
              value={add}
              onChange={(e) => setAdd(e.target.value as Role)}
            >
              <option value="">Add role…</option>
              {missing.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              variant="secondary"
              disabled={!add}
              loading={mutate.isPending}
              onClick={() => add && mutate.mutate({ role: add, grant: true })}
            >
              Grant
            </Button>
          </div>
        )}
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-fg-muted">
        {new Date(user.createdAt).toLocaleDateString()}
      </td>
    </tr>
  );
}

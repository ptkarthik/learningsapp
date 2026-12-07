'use client';
import { useQuery } from '@tanstack/react-query';
import { Badge, Card, CardContent, CardHeader, CardTitle, Skeleton, Stat } from '@devskill/ui';
import { api } from '@/lib/api';

interface Stats {
  users: number;
  verified: number;
  last7Days: number;
  onboarded: number;
}
interface Health {
  status: string;
  uptimeSeconds: number;
  database: { ok: boolean; kind: string; latencyMs: number };
  email: { transport: string };
  nodeVersion: string;
  environment: string;
  memoryMb: number;
}

export default function AdminOverview() {
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api<Stats>('/admin/stats') });
  const health = useQuery({
    queryKey: ['admin', 'health'],
    queryFn: () => api<Health>('/admin/health'),
    refetchInterval: 30_000,
  });
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.data ? (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              <Stat label="Total" value={stats.data.users} />
              <Stat label="Email verified" value={stats.data.verified} />
              <Stat label="Onboarded" value={stats.data.onboarded} />
              <Stat label="New, last 7 days" value={stats.data.last7Days} />
            </div>
          ) : (
            <Skeleton className="h-16" />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>System health</CardTitle>
          {health.data && (
            <Badge tone={health.data.status === 'ok' ? 'success' : 'danger'}>
              {health.data.status === 'ok' ? 'Healthy' : 'Degraded'}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {health.data ? (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-3">
              <div>
                <dt className="text-fg-muted">Database</dt>
                <dd>
                  {health.data.database.kind} ·{' '}
                  {health.data.database.ok ? `${health.data.database.latencyMs} ms` : 'unreachable'}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Email transport</dt>
                <dd>{health.data.email.transport}</dd>
              </div>
              <div>
                <dt className="text-fg-muted">Environment</dt>
                <dd>{health.data.environment}</dd>
              </div>
              <div>
                <dt className="text-fg-muted">Uptime</dt>
                <dd>{Math.floor(health.data.uptimeSeconds / 60)} min</dd>
              </div>
              <div>
                <dt className="text-fg-muted">Memory (RSS)</dt>
                <dd>{health.data.memoryMb} MB</dd>
              </div>
              <div>
                <dt className="text-fg-muted">Node.js</dt>
                <dd>{health.data.nodeVersion}</dd>
              </div>
            </dl>
          ) : health.error ? (
            <p className="text-sm text-danger">{health.error.message}</p>
          ) : (
            <Skeleton className="h-16" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

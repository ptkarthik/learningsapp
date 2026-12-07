'use client';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from '@devskill/ui';
import { api, ApiError } from '@/lib/api';
import { PublicHeader } from '@/components/public-header';

interface Mail {
  id: number;
  to: string;
  subject: string;
  text: string;
  createdAt: string;
}

/** Development-only view of emails captured by the dev-outbox transport. */
export default function DevMailboxPage() {
  const q = useQuery({
    queryKey: ['dev-mailbox'],
    queryFn: () => api<Mail[]>('/dev/mailbox'),
    refetchInterval: 3000,
    retry: false,
  });
  const disabled = q.error instanceof ApiError && q.error.status === 404;
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto max-w-3xl space-y-4 px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">Development mailbox</h1>
        <Alert tone="warning" title="Not real email">
          In development, emails are stored in the database instead of being sent. This page is disabled in
          production and whenever SMTP is configured.
        </Alert>
        {disabled && <EmptyState title="Mailbox disabled" description="EMAIL_TRANSPORT is not dev-outbox." />}
        {q.data?.length === 0 && (
          <EmptyState title="No emails yet" description="Sign up to receive a verification email." />
        )}
        {q.data?.map((m) => {
          const url = m.text.match(/https?:\/\/\S+/)?.[0];
          return (
            <Card key={m.id}>
              <CardHeader>
                <CardTitle>{m.subject}</CardTitle>
                <p className="text-xs text-fg-muted">
                  To {m.to} · {new Date(m.createdAt).toLocaleString()}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="whitespace-pre-wrap break-all font-mono text-xs text-fg-muted">{m.text}</pre>
                {url && (
                  <Button asChild size="sm">
                    <a href={url}>Open link</a>
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </main>
    </>
  );
}

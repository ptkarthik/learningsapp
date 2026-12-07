'use client';
import { Button } from '@devskill/ui';
import { authClient } from '@/lib/auth-client';
import { useMeta } from '@/lib/meta';

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-fg-muted">{subtitle}</p>}
    </div>
  );
}

const PROVIDER_LABEL: Record<string, string> = { github: 'GitHub', google: 'Google' };

/** Renders buttons only for providers the API reports as configured. */
export function SocialButtons({ callbackURL }: { callbackURL: string }) {
  const meta = useMeta();
  const providers = meta.data?.socialProviders ?? [];
  if (providers.length === 0) return null;
  return (
    <div className="mb-4 space-y-2">
      {providers.map((p) => (
        <Button
          key={p}
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => authClient.signIn.social({ provider: p as 'github' | 'google', callbackURL })}
        >
          Continue with {PROVIDER_LABEL[p] ?? p}
        </Button>
      ))}
      <div className="flex items-center gap-3 py-2 text-xs text-fg-subtle">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

/** Safe post-login redirect: only same-site relative paths. */
export function safeNext(next: string | null, fallback = '/dashboard') {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

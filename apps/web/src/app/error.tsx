'use client';
import { Button } from '@devskill/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-fg-muted">An unexpected error occurred. You can try again.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}

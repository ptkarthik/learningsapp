import Link from 'next/link';
import { Button } from '@devskill/ui';

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-fg-muted">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <Button asChild className="mt-2">
        <Link href="/">Go home</Link>
      </Button>
    </main>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, cn } from '@devskill/ui';
import { Logo } from './logo';
import { ThemeMenu } from './theme-menu';
import { CommandPalette } from './command-palette';
import { useMe } from '@/lib/queries';

/** Header for public pages (landing, catalogue, lessons, search). Adapts to signed-in visitors. */
export function PublicHeader() {
  const me = useMe();
  const pathname = usePathname();
  const learnActive = pathname.startsWith('/learn') || pathname.startsWith('/concepts');
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-4">
        <Logo />
        <nav aria-label="Main" className="flex items-center sm:ml-4">
          <Link
            href="/learn"
            aria-current={learnActive ? 'page' : undefined}
            className={cn(
              'rounded-md px-2 py-1.5 text-sm font-medium text-fg-muted hover:bg-surface-2 hover:text-fg sm:px-3',
              learnActive && 'bg-surface-2 text-fg',
            )}
          >
            Catalogue
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <CommandPalette />
          <ThemeMenu />
          {me.data ? (
            <Button asChild>
              <Link href="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild className="hidden sm:inline-flex">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/sign-up">Get started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

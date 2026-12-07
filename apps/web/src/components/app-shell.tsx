'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { BookOpen, ClipboardCheck, LayoutDashboard, LogOut, Settings, Shield } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
  Skeleton,
  cn,
} from '@devskill/ui';
import { Logo } from './logo';
import { ThemeMenu } from './theme-menu';
import { authClient } from '@/lib/auth-client';
import { isAdmin, isReviewer, useMe } from '@/lib/queries';
import { CommandPalette } from './command-palette';
import { ApiError } from '@/lib/api';
import { useActivityHeartbeat } from '@/lib/use-heartbeat';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/learn', label: 'Catalogue', icon: BookOpen },
];

/** Authenticated application frame: loads the current user, enforces onboarding, reports activity. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const onboarded = Boolean(me.data?.profile.onboardingCompletedAt);
  useActivityHeartbeat(onboarded);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    } else if (me.data && !onboarded && pathname !== '/onboarding') {
      router.replace('/onboarding');
    }
  }, [me.error, me.data, onboarded, pathname, router]);

  const signOut = async () => {
    await authClient.signOut();
    qc.clear();
    router.replace('/sign-in');
  };

  const nav = [
    ...NAV,
    ...(isAdmin(me.data)
      ? [{ href: '/admin', label: 'Admin', icon: Shield }]
      : isReviewer(me.data)
        ? [{ href: '/admin/content/review', label: 'Review', icon: ClipboardCheck }]
        : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Logo href="/dashboard" />
          {onboarded && (
            <nav aria-label="Main" className="ml-4 hidden items-center gap-1 sm:flex">
              {nav.map((n) => {
                const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg [&_svg]:size-4',
                      active && 'bg-surface-2 text-fg',
                    )}
                  >
                    <n.icon aria-hidden="true" />
                    {n.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-1">
            {onboarded && <CommandPalette />}
            <ThemeMenu />
            {me.data ? (
              <Menu>
                <MenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full">
                    <Avatar name={me.data.name} src={me.data.image} />
                    <span className="sr-only">Account menu</span>
                  </Button>
                </MenuTrigger>
                <MenuContent>
                  <MenuLabel>
                    <span className="block font-medium text-fg">{me.data.name}</span>
                    <span className="block truncate">{me.data.email}</span>
                  </MenuLabel>
                  <MenuSeparator />
                  {nav.map((n) => (
                    <MenuItem key={n.href} className="sm:hidden" onSelect={() => router.push(n.href)}>
                      <n.icon /> {n.label}
                    </MenuItem>
                  ))}
                  <MenuItem onSelect={() => router.push('/settings/profile')}>
                    <Settings /> Profile settings
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem onSelect={signOut}>
                    <LogOut /> Sign out
                  </MenuItem>
                </MenuContent>
              </Menu>
            ) : (
              <Skeleton className="size-8 rounded-full" />
            )}
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {me.isPending || (me.data && !onboarded && pathname !== '/onboarding') ? (
          <PageSkeleton />
        ) : me.data ? (
          children
        ) : null}
        {me.error && !(me.error instanceof ApiError && me.error.status === 401) && (
          <p role="alert" className="text-sm text-danger">
            Could not load your account: {me.error.message}
          </p>
        )}
      </main>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}

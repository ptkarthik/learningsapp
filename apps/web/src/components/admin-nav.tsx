'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@devskill/ui';

const LINKS = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/users', label: 'Users' },
  {
    href: '/admin/content',
    label: 'Content',
    exact: false,
    not: ['/admin/content/review', '/admin/content/technologies'],
  },
  { href: '/admin/content/technologies', label: 'Technologies' },
  { href: '/admin/content/review', label: 'Review queue' },
  { href: '/admin/audit', label: 'Audit log' },
];

export function AdminNav({ reviewerOnly = false }: { reviewerOnly?: boolean }) {
  const pathname = usePathname();
  const links = reviewerOnly ? LINKS.filter((l) => l.href === '/admin/content/review') : LINKS;
  const isActive = (l: (typeof LINKS)[number]) =>
    l.exact
      ? pathname === l.href
      : (pathname === l.href || pathname.startsWith(`${l.href}/`)) &&
        !l.not?.some((n) => pathname.startsWith(n));
  return (
    <nav
      aria-label="Admin"
      className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none]"
    >
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={isActive(l) ? 'page' : undefined}
          className={cn(
            'shrink-0 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-fg-muted hover:text-fg',
            isActive(l) && 'border-accent text-fg',
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

'use client';
import { usePathname } from 'next/navigation';
import { isAdmin, isReviewer, useMe } from '@/lib/queries';
import { AdminNav } from '@/components/admin-nav';
import { EmptyState } from '@devskill/ui';
import { ShieldOff } from 'lucide-react';

/** Paths reviewers (without admin) may open: the review queue, revisions and lesson previews. */
const reviewerPath = (p: string) =>
  p.startsWith('/admin/content/review') || /^\/admin\/content\/[^/]+\/preview$/.test(p);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const pathname = usePathname();
  const admin = isAdmin(me.data);
  if (!admin && !(isReviewer(me.data) && reviewerPath(pathname))) {
    return (
      <EmptyState
        icon={<ShieldOff />}
        title="Admins only"
        description="You don't have access to this part of the admin area."
      />
    );
  }
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {admin ? 'Administration' : 'Content review'}
      </h1>
      <AdminNav reviewerOnly={!admin} />
      {children}
    </div>
  );
}

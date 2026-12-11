import { PublicHeader } from '@/components/public-header';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-[96rem] flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}

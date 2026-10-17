'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { Role } from '@/lib/shared';
import { useAuth } from './auth-provider';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (status === 'unauthenticated') router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);
  if (status !== 'authenticated') {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-60 border-r bg-sidebar p-4 md:block">
          <Skeleton className="h-7 w-32" />
        </div>
        <div className="flex-1 space-y-3 p-8">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

/** Hides a page from roles below `role` (the API enforces the same rule). */
export function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  const { atLeast } = useAuth();
  if (!atLeast(role)) {
    return <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">This page is available to {role === 'ADMIN' ? 'admins' : 'managers and admins'}.</p>;
  }
  return <>{children}</>;
}
